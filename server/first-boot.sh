#!/bin/bash
# EC2 user data. Runs once, on first boot, as root. Only joins Tailscale; server/setup.sh
# does the rest over SSH. Changing this file means REPLACING the host, so keep it small.
# No secrets here: anyone on the host can read user data.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
base=https://pkgs.tailscale.com/stable/ubuntu/noble
curl -fsSL --retry 5 "$base.noarmor.gpg" -o /usr/share/keyrings/tailscale-archive-keyring.gpg
curl -fsSL --retry 5 "$base.tailscale-keyring.list" -o /etc/apt/sources.list.d/tailscale.list
apt-get update -q
apt-get install -yq tailscale jq

# Until someone approves the host, print a login link to the EC2 console output at
# every boot. Only people with AWS access can read it. A reboot makes a fresh link.
cat > /usr/local/sbin/tailscale-join <<'JOIN'
#!/bin/bash
set -uo pipefail
for _ in $(seq 30); do
  state=$(tailscale status --json 2>/dev/null | jq -r .BackendState)
  [ "$state" = NeedsLogin ] && break
  [ "$state" = Running ] && exit 0
  sleep 1
done
exec tailscale up --ssh --hostname=pi-roam > /dev/console 2>&1
JOIN
chmod 0755 /usr/local/sbin/tailscale-join
cat > /etc/systemd/system/tailscale-join.service <<'UNIT'
[Unit]
Description=Ask for approval to join Tailscale (login link in the EC2 console output)
After=tailscaled.service network-online.target
Wants=tailscaled.service network-online.target

[Service]
ExecStart=/usr/local/sbin/tailscale-join

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now --no-block tailscale-join.service
