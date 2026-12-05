# Backup and restore

Backups are two files: a PostgreSQL custom-format dump and a tar archive of `/data/media`.

From a host that already runs the production Compose project:

```sh
sh scripts/backup.sh ./backups
```

Restore replaces the live database and media. The script stops unless the third argument is `--confirm`:

```sh
sh scripts/restore.sh ./backups/alsakr-STAMP.dump ./backups/alsakr-media-STAMP.tar.gz --confirm
```

Take a fresh backup before restoring. Restart the API and web containers after a restore so open database connections pick up the restored data. Do not restore into a database you have not identified.
