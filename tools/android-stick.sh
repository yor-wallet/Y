#!/usr/bin/env bash
# 16.0.0 — essai de la clé USB sur un vrai Android (émulateur « default » avec adb root) : branche et débranche une VRAIE clé USB simulée par le noyau
# (périphérique « mass storage » sur le contrôleur USB factice dummy_hcd), sur l'ordre du test RealStickTest (lignes « STICK » du journal).
#   tools/android-stick.sh setup            prépare le téléphone virtuel (une fois après chaque démarrage)
#   tools/android-stick.sh follow           suit le journal et exécute plug / unplug (à laisser tourner pendant le test)
#   tools/android-stick.sh plug | unplug    à la main
set -u; A="${ADB:-/opt/android-sdk/platform-tools/adb} -s ${SERIAL:-emulator-5554}"; H="$(cd "$(dirname "$0")" && pwd)"
case "${1:-}" in
  setup) timeout 30 $A root >/dev/null; timeout 60 $A push "$H/android-stick-device.sh" /data/local/tmp/stick.sh >/dev/null; timeout 100 $A shell sh /data/local/tmp/stick.sh setup;;
  plug|unplug) timeout 40 $A shell sh /data/local/tmp/stick.sh "$1" 1;;
  follow) $A logcat -T 1 -v raw -s STICK:I | while read -r l; do l="${l%$'\r'}"; case "$l" in plug|unplug) echo "$(date +%T) $l"; timeout 40 $A shell sh /data/local/tmp/stick.sh "$l" 1 </dev/null | tail -1;; esac; done;;
  *) sed -n 2,8p "$0";;
esac
