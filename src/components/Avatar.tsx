import { avatarColor, initials } from "../lib/format";
import { Icon } from "./Icons";

interface Props {
  name: string;
  seed?: string;
  size?: number;
  group?: boolean;
  online?: boolean;
  photo?: string | null;
}

export function Avatar({ name, seed, size = 48, group = false, online = false, photo = null }: Props) {
  return (
    <div
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        background: group ? "#8696a0" : avatarColor(seed ?? name),
      }}
    >
      {photo && !group ? (
        <img className="avatar-photo" src={photo} alt="" />
      ) : group ? (
        <Icon name="group" size={size * 0.55} />
      ) : (
        initials(name)
      )}
      {online && <span className="avatar-online" />}
    </div>
  );
}
