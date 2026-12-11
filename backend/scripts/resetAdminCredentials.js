const path = require('path');
const readline = require('readline');
const bcrypt = require('bcryptjs');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { connectDatabase } = require('../config/db');
const Admin = require('../models/Admin');
const mongoose = require('mongoose');

function promptHidden(question) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
      });
      rl.question(question, (answer) => {
        rl.close();
        resolve(answer);
      });
      return;
    }

    process.stdout.write(question);
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let value = '';
    const onData = (char) => {
      if (char === '\r' || char === '\n') {
        stdin.setRawMode(Boolean(wasRaw));
        stdin.pause();
        stdin.removeListener('data', onData);
        process.stdout.write('\n');
        resolve(value);
      } else if (char === '\u0003') {
        stdin.setRawMode(Boolean(wasRaw));
        stdin.pause();
        process.stdout.write('\n');
        process.exit(1);
      } else if (char === '\u007f' || char === '\b') {
        if (value.length > 0) {
          value = value.slice(0, -1);
          process.stdout.write('\b \b');
        }
      } else {
        value += char;
        process.stdout.write('*');
      }
    };

    stdin.on('data', onData);
  });
}

function promptText(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function run() {
  const defaultUserId = (process.env.ADMIN_USER_ID || 'admin').trim();

  let userId = process.env.RESET_ADMIN_USER_ID;
  let password = process.env.RESET_ADMIN_PASSWORD;

  if (!userId) {
    const entered = await promptText(`Administrator User ID [${defaultUserId}]: `);
    userId = (entered && entered.trim()) || defaultUserId;
  } else {
    userId = userId.trim();
  }

  if (!userId) {
    throw new Error('Administrator User ID cannot be empty.');
  }

  if (!password) {
    const first = await promptHidden('Enter new administrator password (min 8 characters): ');
    const confirm = await promptHidden('Confirm new administrator password: ');
    if (first !== confirm) {
      throw new Error('Passwords do not match. Aborting without changes.');
    }
    password = first;
  }

  const cleanPassword = typeof password === 'string' ? password.trim() : '';
  if (cleanPassword.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  await connectDatabase();

  const passwordHash = await bcrypt.hash(cleanPassword, 12);
  const admin = await Admin.findOneAndUpdate(
    { userId },
    {
      $set: {
        userId,
        passwordHash,
        name: 'Security Administrator',
        role: 'ADMIN',
        active: true
      }
    },
    { upsert: true, new: true }
  );

  console.log(`\n[Auth] Administrator account '${admin.userId}' has been securely configured in MongoDB (bcrypt hashed).`);
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error(`\n[Admin Setup Error] ${err.message}`);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect().catch(() => {});
  }
  process.exit(1);
});
