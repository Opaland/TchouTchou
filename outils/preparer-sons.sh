#!/usr/bin/env bash
# Fabrique les sons du train (public/sons) à partir des aperçus publics de Freesound.
# Usage : outils/preparer-sons.sh <dossier des aperçus> ; le dossier contient <numéro>.mp3 (aperçu
# de qualité haute), téléchargés depuis les pages citées dans docs/SONS.md (licence relue ce jour-là).
# Chaque son est découpé, passé en mono, débarrassé de son grondement, éclairci pour un haut-parleur
# de téléphone, mis au même niveau de crête, puis encodé en MP3 léger.
# Les boucles sont coupées franc : c'est l'application qui fond la fin dans le début au chargement
# (voir src/domaine/sons.ts), car un MP3 ajoute un court silence qu'on ne maîtrise pas ici.
set -euo pipefail
source="${1:?dossier des aperçus}"
sortie="$(dirname "$0")/../public/sons"
mkdir -p "$sortie"
travail="$(mktemp -d)"
trap 'rm -rf "$travail"' EXIT

# piece <numéro> <début s> <durée s> [<filtres>] : un morceau en WAV, nommé pour l'assemblage ; rend son chemin.
piece() {
  local numero="$1" debut="$2" duree="$3" filtres="${4:-anull}" wav
  wav="$(mktemp -p "$travail" XXXXXX.wav)"
  ffmpeg -hide_banner -loglevel error -y -i "$source/$numero.mp3" -ac 1 -ar 44100 \
    -af "atrim=start=${debut}:duration=${duree},asetpts=PTS-STARTPTS,highpass=f=40,${filtres}" -c:a pcm_f32le "$wav"
  echo "$wav"
}

# finir <wav> <nom> <crête visée dB> : mise à niveau et encodage.
finir() {
  local wav="$1" nom="$2" crete="$3" mesure gain
  mesure=$(ffmpeg -hide_banner -nostats -i "$wav" -af volumedetect -f null - 2>&1 | sed -n 's/.*max_volume: \(-\{0,1\}[0-9.]*\) dB.*/\1/p')
  gain=$(awk -v m="$mesure" -v c="$crete" 'BEGIN { printf "%.1f", c - m }')
  ffmpeg -hide_banner -loglevel error -y -i "$wav" -af "volume=${gain}dB" -ac 1 -ar 44100 -map_metadata -1 -codec:a libmp3lame -b:a 64k "$sortie/$nom.mp3"
  echo "$nom : gain ${gain} dB"
}

# extrait <numéro> <nom> <début s> <durée s> <crête dB> [<filtres>]
extrait() { finir "$(piece "$1" "$3" "$4" "${6:-anull}")" "$2" "$5"; }

# colle <nom> <crête dB> <wav>... : les morceaux bout à bout.
colle() {
  local nom="$1" crete="$2" liste
  shift 2
  liste="$(mktemp -p "$travail" XXXXXX.txt)"
  printf "file '%s'\n" "$@" > "$liste"
  ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i "$liste" -c:a pcm_f32le "$travail/$nom.wav"
  finir "$travail/$nom.wav" "$nom" "$crete"
}

silence() {
  local wav
  wav="$(mktemp -p "$travail" XXXXXX.wav)"
  ffmpeg -hide_banner -loglevel error -y -f lavfi -i "anullsrc=r=44100:cl=mono" -t "$1" -c:a pcm_f32le "$wav"
  echo "$wav"
}

# Fondus d'entrée et de sortie d'un coup joué une fois : fondus <durée> <entrée> <sortie>.
fondus() { awk -v d="$1" -v e="$2" -v s="$3" 'BEGIN { printf "afade=t=in:d=%s,afade=t=out:st=%.3f:d=%s", e, d - s, s }'; }

# ── Les moteurs, en boucle d'au moins 8 secondes ──────────────────────────────
# Le ralenti de la diesel bat toutes les 0,21426 s. L'application ôte 0,15 s en fondant la fin dans le début :
# 39 battements + 0,15 s = 8,506 s, pour que le battement ne saute pas à chaque tour de boucle.
extrait 146326 diesel-moteur          3.00 8.506 -6 "highpass=f=80,equalizer=f=900:t=o:w=2:g=9"
extrait 436106 grande-vitesse-passage 9.00 9.000 -6 "highpass=f=120,equalizer=f=1100:t=o:w=2:g=6"
extrait 216730 tram-roulement        23.40 10.00 -6 "highpass=f=280,highpass=f=280,equalizer=f=1000:t=o:w=2:g=8"
extrait 698328 regional-moteur       24.00 10.00 -6 "highpass=f=120,equalizer=f=900:t=o:w=2:g=5"
extrait 259277 marchandises-roulement 13.50 10.00 -6 "highpass=f=100,equalizer=f=900:t=o:w=2:g=5"
extrait 860233 autorail-moteur       27.00 9.200 -6 "highpass=f=90,equalizer=f=900:t=o:w=2:g=8"
# Le petit moteur de jouet ne tient son régime que deux secondes : neuf secondes sont faites de morceaux
# de longueurs et de hauteurs inégales, pour qu'on n'entende pas de retour régulier.
piles="$(piece 592498 1.20 1.60)"
for m in "1.50 1.45 0.97" "1.25 1.20 1.03" "1.40 1.55 0.99" "1.20 1.30 1.02" "1.60 1.35 0.96" "1.30 1.55 1.01" "1.20 1.50 0.98"; do
  read -r debut duree hauteur <<< "$m"
  suite="$(piece 592498 "$debut" "$duree" "asetrate=44100*${hauteur},aresample=44100")"
  joint="$(mktemp -p "$travail" XXXXXX.wav)"
  ffmpeg -hide_banner -loglevel error -y -i "$piles" -i "$suite" -filter_complex "acrossfade=d=0.20:c1=qsin:c2=qsin" -c:a pcm_f32le "$joint"
  piles="$joint"
done
finir "$piles" piles-moteur -6

# ── Les roues sur un joint de rail ────────────────────────────────────────────
extrait 825616 roues-joint 20.11 0.200 -3 "highpass=f=150,$(fondus 0.2 0.004 0.08)"

# ── La vapeur ─────────────────────────────────────────────────────────────────
extrait 623817 vapeur-tchou 0 0.685 -3 "$(fondus 0.685 0.004 0.05)"
extrait 9922 vapeur-sifflet-proche 5.60 2.40 -3 "highpass=f=200,$(fondus 2.4 0.06 0.35)"

# ── Les avertisseurs ──────────────────────────────────────────────────────────
# Sous 250 Hz, la corne de la diesel traînait le grondement de son moteur (43 Hz).
extrait 278176 diesel-corne-nette 11.10 1.80 -3 "highpass=f=250,highpass=f=250,$(fondus 1.8 0.03 0.2)"
extrait 564696 piles-klaxon-coup 0.09 0.40 -3 "$(fondus 0.4 0.005 0.05)"
coup="$(piece 564696 0.09 0.36 "$(fondus 0.36 0.005 0.05)")"
colle piles-klaxon -3 "$coup" "$(silence 0.08)" "$coup"
rm "$sortie/piles-klaxon-coup.mp3"
# Deux tons : la même vraie corne, puis une quarte en dessous.
haut="$(piece 647668 0.04 0.55 "$(fondus 0.55 0.02 0.08)")"
bas="$(piece 647668 0.04 0.55 "asetrate=44100*0.7492,aresample=44100,$(fondus 0.734 0.02 0.15)")"
colle grande-vitesse-deux-tons -3 "$haut" "$bas"
# La trompe du train à étage : la grave, puis une tierce au-dessus.
grave="$(piece 747798 0.04 0.45 "$(fondus 0.45 0.02 0.08)")"
aigue="$(piece 747798 0.04 0.90 "asetrate=44100*1.26,aresample=44100,$(fondus 0.714 0.02 0.12)")"
colle regional-trompe -3 "$grave" "$(silence 0.05)" "$aigue"
extrait 455157 marchandises-corne 1.40 2.60 -3 "highpass=f=220,highpass=f=220,$(fondus 2.6 0.05 0.35)"
bref="$(piece 684655 0.00 0.22 "$(fondus 0.22 0.01 0.05)")"
long="$(piece 684655 0.00 0.55 "$(fondus 0.55 0.01 0.12)")"
colle autorail-tut-tut -3 "$bref" "$(silence 0.07)" "$long"
# La cloche du tram : deux coups du même « ding ».
ding="$(piece 543825 0.38 0.34 "highpass=f=500,$(fondus 0.34 0.003 0.08)")"
dernier="$(piece 543825 0.38 0.80 "highpass=f=500,$(fondus 0.80 0.003 0.35)")"
colle tram-cloche -3 "$ding" "$dernier"

# ── La voie et la gare ────────────────────────────────────────────────────────
# Prête à brancher, pas encore servie par l'application : elle va dans outils/sons.
sortie_app="$sortie"; sortie="$(dirname "$0")/sons"; mkdir -p "$sortie"
extrait 531031 clochette 0.02 1.00 -3 "$(fondus 1.0 0.002 0.2)"
sortie="$sortie_app"
extrait 574678 passage-a-niveau 54.00 6.00 -4 "highpass=f=300,$(fondus 6.0 0.02 0.6)"
extrait 374273 carillon-cloche 0 3.20 -3 "$(fondus 3.2 0.002 1.2)"

# ── L'ambiance ────────────────────────────────────────────────────────────────
extrait 628029 ambiance-oiseaux 4.00 24.00 -6 "highpass=f=400"
extrait 805466 ambiance-grillons 18.00 14.00 -6 "highpass=f=700"
