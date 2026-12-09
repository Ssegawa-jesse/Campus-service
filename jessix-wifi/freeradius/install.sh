#!/usr/bin/env bash
# Installs the Jessix WiFi FreeRADIUS configuration on Ubuntu/Debian.
# Usage: sudo ./install.sh
# Then put the database settings in /etc/default/freeradius (see below) and restart.
set -euo pipefail

RADDB=${RADDB:-/etc/freeradius/3.0}
HERE="$(cd "$(dirname "$0")" && pwd)"

if [ ! -d "$RADDB" ]; then
  echo "FreeRADIUS config not found at $RADDB. Install it first:"
  echo "  sudo apt install freeradius freeradius-postgresql freeradius-utils"
  exit 1
fi

cp "$HERE/mods-available/sql" "$RADDB/mods-available/sql"
ln -sf ../mods-available/sql "$RADDB/mods-enabled/sql"

cp "$HERE/sites-available/jessix" "$RADDB/sites-available/jessix"
rm -f "$RADDB/sites-enabled/default"
ln -sf ../sites-available/jessix "$RADDB/sites-enabled/jessix"

chown -R freerad:freerad "$RADDB/mods-available/sql" "$RADDB/sites-available/jessix" 2>/dev/null || true

if [ -f /etc/default/freeradius ] && ! grep -q JESSIX_DB_HOST /etc/default/freeradius; then
  cat >> /etc/default/freeradius <<'CONF'

# Jessix WiFi database (same PostgreSQL database as the Node.js backend)
export JESSIX_DB_HOST=localhost
export JESSIX_DB_PORT=5432
export JESSIX_DB_NAME=jessix
export JESSIX_DB_USER=jessix
export JESSIX_DB_PASS=jessix
export TZ=Africa/Kampala
CONF
  echo "Added database settings to /etc/default/freeradius - edit the password there."
fi

echo "Done. Check the config with:  sudo freeradius -XC"
echo "Then restart:                  sudo systemctl restart freeradius"
