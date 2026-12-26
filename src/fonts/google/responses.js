// What Google would answer for each font style sheet, read by next/font in place of asking (next.config.js).
const path = require('path');
const styles = require('./styles.json');

module.exports = Object.fromEntries(Object.entries(styles).map(([address, css]) => [
  address,
  css.replace(/src: url\((.+?)\)/g, (_, file) => `src: url(${path.join(__dirname, file)})`),
]));
