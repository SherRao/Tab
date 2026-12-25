import { avatarHue, inColor, resolveAvatar, type AvatarSource } from "@/lib/avatars";
import { personColors } from "@/lib/person-colors";
import type { EventDetail } from "@/lib/queries";

/** A participant as the tab shows them; serializable, with no account id. */
export interface TabPerson {
  id: number;
  /** A linked account's current display name wins over the name on the tab. */
  name: string;
  /** Index into `IDENTICON_PALETTE`; the same on every page of the tab. */
  color: number | undefined;
  /** Their picture, in that color. */
  avatar: AvatarSource;
}

/** Everyone on a tab, in the order they were added, which decides who keeps a color in a clash. */
export function tabPeople(
  participants: Pick<
    EventDetail["participants"][number],
    "id" | "name" | "userId" | "userAvatar" | "userDisplayName"
  >[],
): TabPerson[] {
  const people = participants.map((p) => {
    const name = p.userDisplayName ?? p.name;
    return {
      id: p.id,
      name,
      picture: resolveAvatar({ userId: p.userId, avatar: p.userAvatar, name }),
    };
  });
  const colors = personColors(people.map(({ id, picture }) => ({ id, hue: avatarHue(picture) })));
  return people.map(({ id, name, picture }) => ({
    id,
    name,
    color: colors.get(id),
    avatar: inColor(picture, colors.get(id)),
  }));
}
