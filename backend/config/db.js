const mongoose = require('mongoose');
const { ISOLATED_DEMO_DATABASE, isProtectedDatabaseName } = require('./demoConfig');

function sanitizeConnectionMessage(message) {
  return String(message || 'Unknown database connection error')
    .replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***:***@')
    .replace(/(password|pwd|secret)=([^&\s]+)/gi, '$1=***');
}

function validateMongoUriFormat(uri) {
  return /^mongodb(\+srv)?:\/\/.+/i.test(uri);
}

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri || !uri.trim()) {
    console.error('\n================================================================================');
    console.error('APPLICATION STARTUP ERROR: Missing Required Environment Variable');
    console.error('--------------------------------------------------------------------------------');
    console.error("The environment variable 'MONGODB_URI' is not set.");
    console.error('For security reasons, no hardcoded database credentials are configured.');
    console.error('Please set MONGODB_URI in your .env file or environment before starting:');
    console.error('    Local:      MONGODB_URI=mongodb://127.0.0.1:27017/gatepass_db');
    console.error('    Production: MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-host>/gatepass_db?retryWrites=true&w=majority');
    console.error('================================================================================\n');
    throw new Error("Startup aborted: Missing required environment variable 'MONGODB_URI'.");
  }

  const trimmedUri = uri.trim();
  if (!validateMongoUriFormat(trimmedUri)) {
    throw new Error("Startup aborted: 'MONGODB_URI' must start with 'mongodb://' or 'mongodb+srv://'.");
  }

  const explicitDbName = process.env.MONGODB_DB_NAME && process.env.MONGODB_DB_NAME.trim();
  const connectOptions = {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    maxPoolSize: 10
  };
  if (explicitDbName) {
    connectOptions.dbName = explicitDbName;
  }

  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(trimmedUri, connectOptions);
  } catch (err) {
    const safeMessage = sanitizeConnectionMessage(err && err.message);
    console.error(`[MongoDB] Connection failed: ${safeMessage}`);
    const safeError = new Error(`MongoDB connection failed: ${safeMessage}`);
    safeError.name = (err && err.name) || 'MongoConnectionError';
    throw safeError;
  }

  const connectedDbName = mongoose.connection.name;
  if (!connectedDbName) {
    await mongoose.disconnect().catch(() => {});
    throw new Error('Startup aborted: Connected database name could not be determined.');
  }
  if (process.env.NODE_ENV === 'production' && (!connectedDbName || connectedDbName === 'test')) {
    await mongoose.disconnect().catch(() => {});
    throw new Error(
      `Startup aborted: Connected to unintended database '${connectedDbName || 'unknown'}' in production. ` +
        "Specify '/gatepass_db' in MONGODB_URI or set MONGODB_DB_NAME=gatepass_db."
    );
  }

  if (process.env.DEMO_MODE === 'true' && process.env.ALLOW_DEMO_RESET === 'true') {
    const configuredDemoDb = process.env.DEMO_DATASET_DB && process.env.DEMO_DATASET_DB.trim();
    if (isProtectedDatabaseName(connectedDbName)) {
      console.warn(
        `[MongoDB] Safety notice: Connected to protected database '${connectedDbName}'. Demonstration reset is strictly blocked.`
      );
    } else if (configuredDemoDb !== ISOLATED_DEMO_DATABASE) {
      console.warn(
        `[MongoDB] Safety notice: DEMO_DATASET_DB='${configuredDemoDb || ''}' must equal '${ISOLATED_DEMO_DATABASE}'. Demonstration reset is blocked.`
      );
    } else if (connectedDbName !== ISOLATED_DEMO_DATABASE) {
      console.warn(
        `[MongoDB] Safety notice: Connected database '${connectedDbName}' is not '${ISOLATED_DEMO_DATABASE}'. Demonstration reset is blocked.`
      );
    }
  }

  console.log(`[MongoDB] Connected cleanly to database: ${connectedDbName}`);
}

module.exports = { connectDatabase, sanitizeConnectionMessage };
