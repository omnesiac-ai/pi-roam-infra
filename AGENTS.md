# Pi Roam infrastructure

- Read `README.md` first. `mise run check` is offline; `mise run plan` only reads AWS.
- `mise run deploy`, `mise run setup` and `iam/setup.sh` change live systems. Ask the owner before each run.
- Never store login tokens, keys, email addresses, private state or live Pi data in this repository.
- Preserve disk and host protection. No forced detach, auto-format or implicit disk replacement.
- `server/first-boot.sh` is EC2 user data: any edit means replacing the host. Put changes in `server/setup.sh`.
- Keep AWS credentials off the server: agents run there. It has no instance role on purpose.
- This repository is public. Account-specific values go in `mise.local.toml`, never in tracked files.
  Never add IP addresses, Tailscale names, resource IDs or incident details.
