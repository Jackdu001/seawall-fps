#!/bin/sh
# Shared secret check for the pre-commit and pre-push hooks.
# Blocks any .env file and any file holding the Sketchfab token's value.
# Never prints the token itself.

# Read the token value from .env, if .env exists.
read_token() {
  if [ -f .env ]; then
    # ".*" before the name also skips a Notepad byte-order mark on line 1
    sed -n 's/^.*SKETCHFAB_TOKEN[[:space:]]*=[[:space:]]*//p' .env \
      | head -n 1 | tr -d '\r"'"'"' '
  fi
}

# True if a path is a .env file (but not .env.example).
is_env_path() {
  case "$1" in
    .env.example|*/.env.example) return 1 ;;
    .env|*/.env|.env.*|*/.env.*) return 0 ;;
  esac
  return 1
}

block() {
  echo "" >&2
  echo "BLOCKED by secret check: $1" >&2
  echo "Nothing was committed or pushed. Remove the secret and try again." >&2
  echo "" >&2
  exit 1
}
