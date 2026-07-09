#!/bin/bash
# Configure PostgreSQL to accept host connections with password authentication
# This allows connections from the Docker host

echo "host    all             all             172.19.0.0/16           md5" >> /var/lib/postgresql/data/pg_hba.conf
echo "host    all             all             0.0.0.0/0               md5" >> /var/lib/postgresql/data/pg_hba.conf
