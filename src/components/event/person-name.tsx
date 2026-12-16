import type { AvatarSource } from "@/lib/avatars";
import { Avatar } from "@/components/ui/avatar";

/** A participant's picture and bold name, kept together on one line. */
export function PersonName({ name, avatar }: { name: string | undefined; avatar?: AvatarSource }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {avatar && <Avatar source={avatar} size="sm" />}
      <span className="font-medium">{name}</span>
    </span>
  );
}
