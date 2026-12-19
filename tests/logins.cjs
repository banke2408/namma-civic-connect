const { readFileSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
module.exports = () => {
  const contents = readFileSync(
    join(
      homedir(),
      ".local",
      "share",
      "namma-civic-connect",
      "local-logins.txt",
    ),
    "utf8",
  );
  return [...contents.matchAll(/Username  (\S+)\nPassword  (\S+)/g)].map(
    ([, username, password]) => ({ username, password }),
  );
};
