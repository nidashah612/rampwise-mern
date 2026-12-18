const express = require('express');
const Building = require('../models/Building');
const { asyncHandler } = require('../lib/http');
const { buildingInput } = require('../lib/validate');
const { requireRole, methodNotAllowed } = require('../middleware/auth');

const router = express.Router();

router.route('/')
  .get(asyncHandler(async (req, res) => {
    const buildings = await Building.find().sort({ name: 1 });
    res.json({ ok: true, buildings });
  }))
  .post(requireRole('admin'), asyncHandler(async (req, res) => {
    const building = await Building.create(buildingInput(req.body)); // duplicate name -> 409
    res.status(201).json({ ok: true, building });
  }))
  .all(methodNotAllowed);

module.exports = router;
