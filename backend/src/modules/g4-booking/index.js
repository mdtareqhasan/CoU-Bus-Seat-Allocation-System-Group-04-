const express = require('express');
const g4Router = require('./g4.routes');

module.exports = { g4Router, createG4Router: () => express.Router().use(g4Router) };
