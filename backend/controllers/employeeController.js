const gatePassService = require('../services/gatePassService');

async function getAllEmployees(req, res, next) {
  try {
    const employees = await gatePassService.getAllEmployees();
    res.json(employees);
  } catch (err) {
    next(err);
  }
}

async function createEmployee(req, res, next) {
  try {
    const employee = await gatePassService.createEmployee(req.body || {});
    res.status(201).json({ success: true, employee });
  } catch (err) {
    next(err);
  }
}

async function updateEmployee(req, res, next) {
  try {
    const updated = await gatePassService.updateEmployee(req.params.employeeId, req.body || {});
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }
    res.json({ success: true, employee: updated });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getAllEmployees,
  createEmployee,
  updateEmployee
};
