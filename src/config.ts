// Your own values come from the environment: see mise.example.toml.
const { env } = process;
export const settings = {
  region: env.PI_ROAM_AWS_REGION || 'us-west-2',
  zone: env.PI_ROAM_AWS_ZONE || 'us-west-2a',
  // A public Canonical Ubuntu 24.04 amd64 release in that region, pinned rather than "latest".
  sourceImage: env.PI_ROAM_UBUNTU_AMI || 'ami-05fbeb7d7a1df9950',
  instanceType: 't3a.medium',
  dataGiB: 50,
  // Both roles come from iam/setup.sh.
  deployRole: 'PiRoamDeploy',
  snapshotRole: 'PiRoamSnapshots',
  budgetUsd: 50,
};

/** The one account the scripts may touch, so a wrong AWS sign-in can't deploy elsewhere. */
export function expectedAccount(): string {
  const id = env.PI_ROAM_AWS_ACCOUNT_ID ?? '';
  if (!/^\d{12}$/.test(id)) {
    throw new Error('Set PI_ROAM_AWS_ACCOUNT_ID in mise.local.toml (copy mise.example.toml)');
  }
  return id;
}

export interface Network {
  vpcId: `vpc-${string}`;
  subnetId: `subnet-${string}`;
}

export function selectNetwork(
  subnets: Array<{
    AvailabilityZone: string;
    VpcId: string;
    SubnetId: string;
    AvailableIpAddressCount: number;
    DefaultForAz: boolean;
    State: string;
  }>,
): Network {
  const [subnet, extra] = subnets.filter(
    (s) =>
      s.DefaultForAz &&
      s.State === 'available' &&
      s.AvailabilityZone === settings.zone &&
      s.AvailableIpAddressCount > 0,
  );
  if (
    !subnet ||
    extra ||
    !/^vpc-[a-f0-9]+$/.test(subnet.VpcId) ||
    !/^subnet-[a-f0-9]+$/.test(subnet.SubnetId)
  ) {
    throw new Error(`Expected one available default subnet in ${settings.zone}`);
  }
  return {
    vpcId: subnet.VpcId as Network['vpcId'],
    subnetId: subnet.SubnetId as Network['subnetId'],
  };
}

interface Image {
  ImageId: string;
  State: string;
  Architecture: string;
  RootDeviceType: string;
  RootDeviceName: string;
  BlockDeviceMappings: Array<{ DeviceName: string; Ebs?: { Encrypted: boolean } }>;
  SourceImageId?: string;
  SourceImageRegion?: string;
}

// Caller restricts the source owner to Canonical, or a copy's owner to self.
export function verifyImage(image: Image | undefined, regionalEncryption: boolean): boolean {
  if (
    image?.State !== 'available' ||
    image.Architecture !== 'x86_64' ||
    image.RootDeviceType !== 'ebs'
  ) {
    throw new Error('Pinned Ubuntu image unavailable or incompatible. Review the image pin.');
  }
  const root = image.BlockDeviceMappings.find((m) => m.DeviceName === image.RootDeviceName)?.Ebs;
  if (!root) throw new Error('Missing root disk mapping');
  if (
    image.ImageId !== settings.sourceImage &&
    (!root.Encrypted ||
      image.SourceImageId !== settings.sourceImage ||
      image.SourceImageRegion !== settings.region)
  ) {
    throw new Error('Expected an encrypted, same-region copy of the pinned Ubuntu AMI');
  }
  return root.Encrypted === true || regionalEncryption === true;
}
