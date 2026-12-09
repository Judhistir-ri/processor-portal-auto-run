require("dotenv").config();

const fs = require("fs");
const path = require("path");

const DOWNLOAD_DIR = path.resolve(
  process.env.DOWNLOAD_DIR || path.join(process.cwd(), "Downloads")
);

function ensureDownloadDir() {
  fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
  return DOWNLOAD_DIR;
}

function listDownloadFiles() {
  ensureDownloadDir();
  return fs.readdirSync(DOWNLOAD_DIR);
}

module.exports = { DOWNLOAD_DIR, ensureDownloadDir, listDownloadFiles };