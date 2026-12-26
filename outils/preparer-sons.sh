#!/usr/bin/env bash
# Fabrique les sons du train (public/sons) à partir des aperçus publics de Freesound.
# Usage : outils/preparer-sons.sh <dossier des aperçus> ; le dossier contient <numéro>.mp3,
# téléchargés à la main depuis les pages citées dans docs/SONS.md (licence relue ce jour-là).
# Chaque son est découpé, passé en mono, mis au même niveau, puis encodé en MP3 léger.
# Les boucles sont coupées franc : c'est l'application qui fond la fin dans le début au chargement
# (voir src/domaine/sons.ts), car un MP3 ajoute un court silence qu'on ne maîtrise pas ici.
set -euo pipefail
source="${1:?dossier des aperçus}"
sortie="$(dirname "$0")/../public/sons"
mkdir -p "$sortie"

# extrait <numéro> <nom> <début s> <durée s> <crête visée dB> <fondus>
extrait() {
  local numero="$1" nom="$2" debut="$3" duree="$4" crete="$5" fondus="$6"
  local coupe="atrim=start=${debut}:duration=${duree},asetpts=PTS-STARTPTS,highpass=f=40"
  local mesure gain
  mesure=$(ffmpeg -hide_banner -nostats -i "$source/$numero.mp3" -ac 1 -af "$coupe,volumedetect" -f null - 2>&1 | sed -n 's/.*max_volume: \(-\{0,1\}[0-9.]*\) dB.*/\1/p')
  gain=$(awk -v m="$mesure" -v c="$crete" 'BEGIN { printf "%.1f", c - m }')
  ffmpeg -hide_banner -loglevel error -y -i "$source/$numero.mp3" -ac 1 -ar 44100 \
    -af "$coupe,volume=${gain}dB${fondus}" -map_metadata -1 -codec:a libmp3lame -b:a 64k "$sortie/$nom.mp3"
  echo "$nom : aperçu $numero, de ${debut} s pendant ${duree} s, gain ${gain} dB"
}

fin() { awk -v d="$1" -v f="$2" 'BEGIN { printf "%.3f", d - f }'; }

extrait 623817 vapeur-echappement 0     0.685 -3 ",afade=t=in:d=0.004,afade=t=out:st=$(fin 0.685 0.05):d=0.05"
extrait 438776 vapeur-sifflet     0.70  1.10  -3 ",afade=t=in:d=0.01,afade=t=out:st=$(fin 1.10 0.08):d=0.08"
extrait 278176 diesel-corne       11.42 1.20  -3 ",afade=t=in:d=0.02,afade=t=out:st=$(fin 1.20 0.10):d=0.10"
extrait 146326 diesel-moteur      3.00  4.30  -6 ""
extrait 750222 grande-vitesse-souffle 2.00 3.30 -6 ""
