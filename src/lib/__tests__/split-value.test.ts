import { describe, expect, it } from "vitest";
import {
  asLeftover,
  asWhole,
  chooseEveryone,
  EVERYONE,
  isCustom,
  kindOf,
  PROPORTIONAL,
  setKind,
  setShareValue,
  splitPeople,
  splitRows,
  toggleGroup,
  togglePerson,
  withoutGroup,
  type SplitValue,
} from "../split-value";

const PEOPLE = [1, 2, 3];
const membersOf = (groupId: number) => (groupId === 7 ? [2, 3] : []);
const rows = (split: SplitValue, quantity = 0) =>
  splitRows(split, membersOf, { peopleIds: PEOPLE, currency: "CAD", quantity });
const equal = (participantId: number) => ({
  participantId,
  weightType: "equal",
  weightValue: 10000,
});

describe("choosing who shares", () => {
  it("narrows Everyone to the one person tapped, then adds and removes", () => {
    const sam = togglePerson(EVERYONE, 2, PEOPLE);
    expect(sam).toMatchObject({ who: "chosen", participantIds: [2] });
    expect(togglePerson(sam, 1, PEOPLE).participantIds).toEqual([2, 1]);
    expect(togglePerson(sam, 2, PEOPLE)).toBe(EVERYONE);
  });

  it("reads Everyone once equal shares cover the whole tab", () => {
    const two = togglePerson(togglePerson(EVERYONE, 1, PEOPLE), 2, PEOPLE);
    expect(togglePerson(two, 3, PEOPLE)).toBe(EVERYONE);
  });

  it("removes a person from a custom split of everyone instead of narrowing it", () => {
    const custom = setKind(EVERYONE, "percent", PEOPLE);
    expect(custom).toMatchObject({ who: "chosen", participantIds: PEOPLE, kind: "percent" });
    expect(togglePerson(custom, 2, PEOPLE).participantIds).toEqual([1, 3]);
    expect(chooseEveryone(togglePerson(custom, 2, PEOPLE), PEOPLE)).toMatchObject({
      participantIds: PEOPLE,
      kind: "percent",
    });
  });

  it("adds a group to the people chosen, and forces equal shares until it is cleared", () => {
    let split = setKind(togglePerson(EVERYONE, 1, PEOPLE), "amount", PEOPLE);
    split = setShareValue(split, 1, "4");
    const grouped = toggleGroup(split, 7, PEOPLE);
    expect(splitPeople(grouped, PEOPLE, membersOf)).toEqual([1, 2, 3]);
    expect(kindOf(grouped)).toBe("equal");
    expect(rows(grouped)).toEqual([
      { groupId: 7, weightType: "equal", weightValue: 10000 },
      equal(1),
    ]);
    expect(rows(withoutGroup(grouped, 7, PEOPLE))).toEqual([
      { participantId: 1, weightType: "amount", weightValue: 400 },
    ]);
  });

  it("counts someone picked by name and through a group once, and a lone group alone", () => {
    const both = toggleGroup(togglePerson(EVERYONE, 2, PEOPLE), 7, PEOPLE);
    expect(rows(both)).toEqual([{ groupId: 7, weightType: "equal", weightValue: 10000 }]);
    expect(withoutGroup(toggleGroup(EVERYONE, 7, PEOPLE), 7, PEOPLE)).toBe(EVERYONE);
  });
});

describe("rows a split saves", () => {
  it("stores Everyone as the people on the tab, and In proportion as nothing", () => {
    expect(rows(EVERYONE)).toEqual(PEOPLE.map(equal));
    expect(rows(PROPORTIONAL)).toEqual([]);
  });

  it("gives a blank fixed amount an equal part of the rest", () => {
    const split = setShareValue(setKind(EVERYONE, "amount", PEOPLE), 1, "10");
    expect(rows(split)).toEqual([
      { participantId: 1, weightType: "amount", weightValue: 1000 },
      equal(2),
      equal(3),
    ]);
  });

  it("stores typed percents in basis points and marks unreadable shares", () => {
    let split = setKind(togglePerson(EVERYONE, 1, PEOPLE), "percent", PEOPLE);
    split = setShareValue(split, 1, "33.33");
    expect(rows(split)).toEqual([{ participantId: 1, weightType: "percent", weightValue: 3333 }]);
    for (const bad of ["x", "-5"]) {
      expect(rows(setShareValue(split, 1, bad))[0].weightValue).toBeNaN();
    }
  });

  it("stores units with their counts, and equal shares until someone has any", () => {
    let split = setKind(EVERYONE, "units", PEOPLE);
    expect(rows(split, 3)).toEqual(PEOPLE.map(equal));
    split = setShareValue(split, 1, "2");
    expect(rows(split, 3)).toEqual([
      { participantId: 1, weightType: "percent", weightValue: 6667, quantity: 2 },
      { participantId: 2, weightType: "percent", weightValue: 0, quantity: 0 },
      { participantId: 3, weightType: "percent", weightValue: 0, quantity: 0 },
    ]);
    expect(isCustom(split)).toBe(true);
  });
});

describe("a stored split of fixed amounts and percents", () => {
  const mixed: SplitValue = {
    who: "mixed",
    participantIds: PEOPLE,
    groupIds: [],
    kind: "equal",
    values: {},
    stored: [{ participantId: 1, weightType: "amount", weightValue: 500 }],
  };

  it("removes the person tapped and splits equally among the rest", () => {
    const next = togglePerson(mixed, 2, PEOPLE);
    expect(next).toMatchObject({ who: "chosen", participantIds: [1, 3], kind: "equal" });
    expect(rows(next)).toEqual([equal(1), equal(3)]);
  });

  it("keeps the names when a group is added", () => {
    expect(toggleGroup(mixed, 7, PEOPLE)).toMatchObject({
      participantIds: PEOPLE,
      groupIds: [7],
    });
  });
});

describe("the first and last item", () => {
  const ab = togglePerson(togglePerson(EVERYONE, 1, PEOPLE), 2, PEOPLE);

  it("carries the split over both ways", () => {
    expect(asLeftover(ab)).toBe(ab);
    expect(asWhole(ab)).toBe(ab);
    expect(asWhole(PROPORTIONAL)).toBe(EVERYONE);
  });

  it("gives a leftover rows when the receipt was stored with nobody selected", () => {
    expect(rows(asLeftover({ ...EVERYONE, stored: [] }))).toEqual(PEOPLE.map(equal));
  });
});
