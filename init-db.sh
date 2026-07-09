#!/bin/bash
# Append more permissive auth rules after the default ones are created
# This will be run by the Docker entrypoint after pg_hba.conf is generated

{
  echo ""
  echo "# Allow connections from docker host and bridge network"
  echo "host    all             all             172.19.0.0/16           md5"
  echo "host    all             all             127.0.0.1/32            md5"
} >> /var/lib/postgresql/data/pg_hba.conf

# Reload the configuration
pg_ctl reload -D /var/lib/postgresql/data || true
