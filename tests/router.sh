#!/usr/bin/env bash
# Run on Linux without a router. Redirect config, service calls and state to a
# temporary directory. No external network or system configuration is used.
set -eo pipefail
export root
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
mkdir -p "$root/etc/config" "$root/etc/init.d" "$root/bin"
export PATH="$root/bin:$PATH"

# Check startup links and notification service actions separately from login.
(
    extra_command() { :; }
    enabled() { test -f "$root/auto"; }
    enable() { touch "$root/auto"; }
    disable() { rm -f "$root/auto"; }
    uci() { echo "$flag"; }
    cat > "$root/etc/init.d/kn-notify" <<'SH'
#!/bin/sh
case "$1" in
    enabled) test -f "$root/notify" ;;
    enable) touch "$root/notify" ;;
    running) test -f "$root/running" ;;
    start) touch "$root/running"; echo start >> "$root/starts" ;;
    stop) rm -f "$root/running" ;;
    disable) rm -f "$root/notify" ;;
esac
SH
    chmod +x "$root/etc/init.d/kn-notify"
    sed "s|/etc/init.d/|$root/etc/init.d/|g; s|/usr/bin/|$root/bin/|g" \
        luci-app-xlnetacc/files/root/etc/init.d/xlnetacc > "$root/init"
    . "$root/init"
    flag=1
    sync_autostart
    sync_autostart
    test -f "$root/auto" && test -f "$root/notify" && test -f "$root/running" || exit 1
    test "$(wc -l < "$root/starts")" -eq 1
    flag=0
    sync_autostart
    test ! -f "$root/auto"
    test ! -f "$root/notify"
    test ! -f "$root/running"
    echo "XLNetAcc startup and notifications OK"
)

# Mock netifd and mwan3. Read member interface names back from the real template.
export cfg="$root/etc/config/mwan3"
echo original > "$cfg"
cat > "$root/bin/uci" <<'SH'
#!/bin/sh
[ "$1" != -q ] || shift
case "$1" in
    changes) echo "$pending"; exit ;;
    set) echo "$2" >> "$root/changes"; exit ;;
    commit) exit 0 ;;
esac
case "$2" in
    network.wan|network.wan2|network.fiber|network.backup_4g) echo interface ;;
    network.wan.metric|network.fiber.metric) echo 10 ;;
    network.wan2.metric|network.backup_4g.metric) echo "${metric:-20}" ;;
    network.*.proto) echo dhcp ;;
    mwan3.wan_m1_w1|mwan3.wan2_m2_w1) echo member ;;
    mwan3.*.interface)
        line=1
        [ "$2" != mwan3.wan2_m2_w1.interface ] || line=2
        awk -v line="$line" '$1 == "option" && $2 == "interface" && ++n == line { print $3 }' "$cfg" | tr -d "'"
        ;;
    mwan3.wan_m1_w1.metric) echo 1 ;;
    mwan3.wan2_m2_w1.metric) echo 2 ;;
esac
SH
for service in ifstatus jsonfilter sleep; do
    printf '#!/bin/sh\nexit 0\n' > "$root/bin/$service"
done
printf '#!/bin/sh\necho " interface backup_4g is online"\n' > "$root/bin/mwan3"
printf '#!/bin/sh\necho "3001:"\necho "3002:"\n' > "$root/bin/ip"
printf '#!/bin/sh\necho "$1" >> "$root/services"\n' > "$root/etc/init.d/mwan3"
chmod +x "$root/bin/"* "$root/etc/init.d/mwan3"
sed "s|/etc/|$root/etc/|g; s|/usr/share/waninfo/|$PWD/luci-app-waninfo/files/usr/share/waninfo/|g; s|/tmp/waninfo.cache|$root/cache|g" \
    luci-app-waninfo/files/usr/bin/waninfo > "$root/waninfo"
wan() { sh "$root/waninfo" "$@"; }
reject() { if wan apply "$@"; then echo 'Invalid pair accepted'; exit 1; fi; }

test "$(wan | cut -f1 | paste -sd,)" = wan,wan2
reject fiber fiber
reject fiber bad/name
reject fiber missing
metric=10 reject fiber backup_4g
pending=dirty reject fiber backup_4g
test "$(cat "$cfg")" = original
test ! -f "$root/services"
wan apply fiber backup_4g
test "$(cat "$root/etc/mwan3.pre-waninfo")" = original
grep -Fx "config interface 'fiber'" "$cfg"
grep -Fx "config interface 'backup_4g'" "$cfg"
test "$(wan | cut -f1 | paste -sd,)" = fiber,backup_4g
wan toggle | grep -F 'switched: backup_4g'
grep -Fx 'mwan3.wan_m1_w1.metric=2' "$root/changes"
grep -Fx 'mwan3.wan2_m2_w1.metric=1' "$root/changes"
wan apply wan2 wan
test "$(wan | cut -f1 | paste -sd,)" = wan2,wan
test "$(cat "$root/etc/mwan3.pre-waninfo")" = original
echo "WAN defaults, validation, backup, custom names, toggle and swapped names OK"
