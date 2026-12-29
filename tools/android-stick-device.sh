#!/system/bin/sh
# clé USB simulée dans l'Android de test : un vrai périphérique « mass storage » branché sur le contrôleur USB factice du noyau
G=/config/usb_gadget/stick; IMG=/data/local/tmp/usb.img
case "$1" in
  setup)
    setenforce 0
    if ! grep -q 'voldmanaged=usb' /vendor/etc/fstab.ranchu; then
      cp /vendor/etc/fstab.ranchu /data/local/tmp/fstab; echo '/devices/*/usb*/** auto auto defaults voldmanaged=usb:auto' >> /data/local/tmp/fstab
      chcon u:object_r:vendor_configs_file:s0 /data/local/tmp/fstab; chmod 644 /data/local/tmp/fstab; mount -o bind /data/local/tmp/fstab /vendor/etc/fstab.ranchu
      setprop ctl.restart vold; sleep 8
    fi
    # le port USB « hôte » du téléphone (Android ne le déclare pas sur l'émulateur) : redémarre l'interface une seule fois
    if ! pm list features | grep -q usb.host; then
      P=/data/local/tmp/perm; mkdir -p $P; cp /vendor/etc/permissions/* $P/; echo '<permissions><feature name="android.hardware.usb.host" /></permissions>' > $P/android.hardware.usb.host.xml
      chmod 755 $P; chmod 644 $P/*; chcon -R u:object_r:vendor_configs_file:s0 $P; mount -o bind $P /vendor/etc/permissions; setprop sys.boot_completed 0; stop; start; echo "interface redémarrée"
    fi
    if [ ! -f $IMG ]; then dd if=/dev/zero of=$IMG bs=1048576 count=64 2>/dev/null; newfs_msdos -F 32 -L MA_CLE $IMG 2>&1 | tail -1; fi
    mkdir -p $G/strings/0x409 $G/configs/c.1/strings/0x409 $G/functions/mass_storage.0
    echo 0x1d6b > $G/idVendor; echo 0x0104 > $G/idProduct; echo 0123456789 > $G/strings/0x409/serialnumber; echo Generic > $G/strings/0x409/manufacturer; echo 'USB Flash Disk' > $G/strings/0x409/product
    echo 1 > $G/functions/mass_storage.0/lun.0/removable; echo $IMG > $G/functions/mass_storage.0/lun.0/file
    [ -e $G/configs/c.1/mass_storage.0 ] || ln -s $G/functions/mass_storage.0 $G/configs/c.1/mass_storage.0
    echo "g1=[$(cat /config/usb_gadget/g1/UDC)] fstab=$(grep -c voldmanaged=usb /vendor/etc/fstab.ranchu) vold=$(pidof vold)";;
  plug) echo dummy_udc.0 > $G/UDC; sleep ${2:-5}; sm list-volumes all;;
  unplug) echo "" > $G/UDC; sleep 2; sm list-volumes all;;
esac
