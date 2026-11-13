#!/bin/sh
# Sauvegarde nocturne de la base, lancée par sauvegarde-seconde-classe.timer sous l'utilisateur postgres.
# 14 jours restent sur le VPS. Si /etc/seconde-classe/restic.env définit RESTIC_REPOSITORY et RESTIC_PASSWORD,
# une copie chiffrée part aussi hors du VPS (7 jours, 4 semaines, 6 mois).
set -eu

dossier=/var/backups/seconde-classe
fichier="$dossier/seconde_classe-$(date +%F).dump"

pg_dump --format=custom --file="$fichier.tmp" seconde_classe
mv "$fichier.tmp" "$fichier"
find "$dossier" -name 'seconde_classe-*.dump' -mtime +14 -delete

if [ -n "${RESTIC_REPOSITORY:-}" ]; then
  restic backup --quiet --tag seconde-classe "$fichier"
  restic forget --quiet --tag seconde-classe --keep-daily 7 --keep-weekly 4 --keep-monthly 6 --prune
fi
