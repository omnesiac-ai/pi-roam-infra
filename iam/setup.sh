#!/bin/bash
# Run once by an administrator, for example in AWS CloudShell, with this folder's files.
#   bash iam/setup.sh <IAM user who deploys> [region]
# Makes PiRoamDeploy, which that user can assume after an MFA sign-in and which can do only
# what this repository needs, and PiRoamSnapshots, which takes the disk snapshots. Safe to repeat.
set -euo pipefail
cd "$(dirname "$0")"
user=${1:-} region=${2:-us-west-2}
[[ $user =~ ^[A-Za-z0-9+=,.@_-]+$ ]] && [[ $region =~ ^[a-z0-9-]+$ ]] || { echo "Usage: setup.sh <IAM user> [region]" >&2; exit 2; }
account=$(aws sts get-caller-identity --query Account --output text)
[[ $account =~ ^[0-9]{12}$ ]] || { echo "Could not read the AWS account" >&2; exit 1; }
fill() { sed -e "s/ACCOUNT_ID/$account/g" -e "s/REGION/$region/g" -e "s/USER_NAME/$user/g" "$1"; }
if [ "${RENDER_ONLY:-}" = 1 ]; then for f in PiRoam*.json; do fill "$f"; done; exit 0; fi

aws iam get-user --user-name "$user" > /dev/null
read -rp "Set up Pi Roam roles in account $account, $region, for user $user? Type yes: " answer
[ "$answer" = yes ] || { echo "Cancelled. Nothing changed." >&2; exit 1; }
role() { # name, description
  aws iam get-role --role-name "$1" > /dev/null 2>&1 ||
    aws iam create-role --role-name "$1" --description "$2" --query Role.Arn --output text \
      --assume-role-policy-document "$(fill "$1-trust.json")"
}
role PiRoamDeploy "Deploys the Pi Roam server"
role PiRoamSnapshots "Data Lifecycle Manager: Pi Roam disk snapshots"
aws iam attach-role-policy --role-name PiRoamSnapshots --policy-arn arn:aws:iam::aws:policy/service-role/AWSDataLifecycleManagerServiceRole
aws iam put-role-policy --role-name PiRoamDeploy --policy-name PiRoamDeploy --policy-document "$(fill PiRoamDeploy-policy.json)"
echo "Done: PiRoamDeploy and PiRoamSnapshots are ready."
