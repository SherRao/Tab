import { resolveAvatar, type AvatarSource } from "./avatars";
import type { DashboardFilter } from "./dashboard-filter";
import {
  computeConsumption,
  computeNetBalances,
  type Consumption,
  type LedgerExpense,
} from "./ledger";
import { groupMemberLookupFor, toLedgerExpenses } from "./ledger-input";
import type { ExpenseWithItems, GroupView, PaymentRow } from "./queries";

/** One tab the viewer is on, with everything its figures need. */
export interface DashboardTab {
  id: number;
  name: string;
  shareToken: string;
  createdAt: Date;
  startsOn: string | null;
  endsOn: string | null;
  currency: string;
  draft: boolean;
  settled: boolean;
  /** In the order they were added, which decides who gets a spare cent on a tie. */
  participants: DashboardParticipant[];
  expenses: ExpenseWithItems[];
  groups: GroupView[];
  payments: PaymentRow[];
}

export interface DashboardParticipant {
  id: number;
  name: string;
  /** The linked account, if any; an unanswered invitation doesn't count. */
  userId: number | null;
  displayName: string | null;
  username: string | null;
  avatar: string | null;
}

/** The viewer's balances in one currency, never netted across tabs. */
export interface NetPosition {
  currency: string;
  owedToViewerCents: number;
  viewerOwesCents: number;
}

/** The tabs that get their own color in the split chart; the rest are "Other". */
const SPLIT_TABS = 5;

export interface SpendingPart {
  /** Index into the currency's `legend`, or null for the tabs grouped as "Other". */
  legendIndex: number | null;
  cents: number;
}

export interface SpendingMonth {
  /** `YYYY-MM`. */
  month: string;
  cents: number;
  /** Adds up to `cents`; in the legend's order, with "Other" last. */
  parts: SpendingPart[];
}

export interface SpendingTab {
  name: string;
  shareToken: string;
  draft: boolean;
  settled: boolean;
  createdAt: Date;
  startsOn: string | null;
  endsOn: string | null;
  cents: number;
}

/** The viewer's own share of receipts in one currency. */
export interface Spending {
  currency: string;
  /** Newest first, without the months that have no spending. */
  months: SpendingMonth[];
  /** Names of the tabs with the most spending, highest first. */
  legend: string[];
  /** Whether tabs beyond the legend were grouped as "Other". */
  hasOther: boolean;
  /** Most recent tab first, without the tabs that have no spending. */
  tabs: SpendingTab[];
}

/** Someone the viewer settles up with. */
export interface DashboardPerson {
  name: string;
  avatar: AvatarSource;
  /** Set only when another linked person on the dashboard has the same name. */
  username: string | null;
  /** The one tab they're on, for a guest or an unanswered invitation; null for an account. */
  tabName: string | null;
}

export interface PersonPayments {
  person: DashboardPerson;
  paidViewerCents: number;
  viewerPaidCents: number;
}

export interface HistoryPayment {
  person: DashboardPerson;
  /** True when the viewer paid them, false when they paid the viewer. */
  sentByViewer: boolean;
  amountCents: number;
  tabName: string;
  shareToken: string;
  recordedAt: Date;
}

/** What the filter covers, each list by currency. */
export interface DashboardSections {
  spending: Spending[];
  /** Highest total moved first, then by name. */
  people: { currency: string; rows: PersonPayments[] }[];
  /** Newest recorded first. */
  history: { currency: string; payments: HistoryPayment[] }[];
}

/** The viewer's own figures: plain data, ordered, with no account or participant ids. */
export interface Dashboard {
  /** Every tab that isn't a draft, whatever the filter. */
  net: NetPosition[];
  /** Null when the filter is invalid. */
  sections: DashboardSections | null;
}

/** A tab with the viewer's place on it and its rounding done once, over every receipt. */
interface ComputedTab {
  tab: DashboardTab;
  viewerId: number;
  expenses: LedgerExpense[];
  consumption: Consumption;
}

/** The UTC calendar day of a stored moment, as `YYYY-MM-DD`. */
function utcDay(moment: Date): string {
  return moment.toISOString().slice(0, 10);
}

/** Most recent first: by start day, or creation day without one, then newest created. */
function byRecency(a: DashboardTab, b: DashboardTab): number {
  const dayA = a.startsOn ?? utcDay(a.createdAt);
  const dayB = b.startsOn ?? utcDay(b.createdAt);
  if (dayA !== dayB) return dayA < dayB ? 1 : -1;
  return b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id;
}

/** The viewer's default currency first, then by code. */
function byCurrency(defaultCurrency: string) {
  return (a: { currency: string }, b: { currency: string }) => {
    if (a.currency === b.currency) return 0;
    if (a.currency === defaultCurrency) return -1;
    if (b.currency === defaultCurrency) return 1;
    return a.currency < b.currency ? -1 : 1;
  };
}

function computeTab(tab: DashboardTab, viewerUserId: number): ComputedTab[] {
  const viewer = tab.participants.find((p) => p.userId === viewerUserId);
  if (!viewer) return [];
  const expenses = toLedgerExpenses(tab.expenses);
  const consumption = computeConsumption(
    tab.participants,
    expenses,
    groupMemberLookupFor(tab.groups),
  );
  return [{ tab, viewerId: viewer.id, expenses, consumption }];
}

function netPositions(tabs: ComputedTab[]): NetPosition[] {
  const byCode = new Map<string, NetPosition>();
  for (const { tab, viewerId, expenses, consumption } of tabs) {
    if (tab.draft) continue;
    const net =
      computeNetBalances(
        tab.participants,
        expenses,
        groupMemberLookupFor(tab.groups),
        tab.payments,
        consumption,
      ).get(viewerId) ?? 0;
    if (net === 0) continue;
    const { currency } = tab;
    const total = byCode.get(currency) ?? { currency, owedToViewerCents: 0, viewerOwesCents: 0 };
    if (net > 0) total.owedToViewerCents += net;
    else total.viewerOwesCents -= net;
    byCode.set(currency, total);
  }
  return [...byCode.values()];
}

/** Whether a UTC day (`YYYY-MM-DD`) is inside the filter; only a range leaves any out. */
function coversDay(filter: DashboardFilter, day: string): boolean {
  if (filter.kind !== "range") return true;
  // ISO days compare in calendar order.
  return (!filter.from || day >= filter.from) && (!filter.to || day <= filter.to);
}

/** The viewer's share of a tab's receipts inside the filter, by month. */
function spendingByMonth(
  { tab, viewerId, consumption }: ComputedTab,
  filter: DashboardFilter,
): Map<string, number> {
  const months = new Map<string, number>();
  tab.expenses.forEach(({ expense }, i) => {
    const day = expense.occurredOn ?? utcDay(expense.createdAt);
    const cents = consumption.splits[i].consumedCents.get(viewerId) ?? 0;
    if (cents === 0 || !coversDay(filter, day)) return;
    const month = day.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + cents);
  });
  return months;
}

/** One currency's spending, from its tabs in recency order. */
function currencySpending(
  currency: string,
  tabs: { tab: DashboardTab; cents: number; months: Map<string, number> }[],
): Spending {
  // A stable sort, so equal amounts keep the more recent tab first.
  const ranked = tabs.toSorted((a, b) => b.cents - a.cents);
  const named = ranked.slice(0, SPLIT_TABS);
  const others = ranked.slice(SPLIT_TABS);
  const monthKeys = new Set(tabs.flatMap(({ months }) => [...months.keys()]));

  return {
    currency,
    legend: named.map(({ tab }) => tab.name),
    hasOther: others.length > 0,
    months: [...monthKeys]
      .sort()
      .reverse()
      .map((month) => {
        const parts: SpendingPart[] = [
          ...named.map(({ months }, legendIndex) => ({
            legendIndex,
            cents: months.get(month) ?? 0,
          })),
          {
            legendIndex: null,
            cents: others.reduce((sum, { months }) => sum + (months.get(month) ?? 0), 0),
          },
        ].filter((part) => part.cents !== 0);
        return { month, cents: parts.reduce((sum, part) => sum + part.cents, 0), parts };
      }),
    tabs: tabs.map(({ tab, cents }) => ({
      name: tab.name,
      shareToken: tab.shareToken,
      draft: tab.draft,
      settled: tab.settled,
      createdAt: tab.createdAt,
      startsOn: tab.startsOn,
      endsOn: tab.endsOn,
      cents,
    })),
  };
}

function spendingSections(tabs: ComputedTab[], filter: DashboardFilter): Spending[] {
  const spent = tabs
    .map((computed) => {
      const months = spendingByMonth(computed, filter);
      const cents = [...months.values()].reduce((sum, value) => sum + value, 0);
      return { tab: computed.tab, cents, months };
    })
    .filter(({ cents }) => cents !== 0);
  return [...Map.groupBy(spent, ({ tab }) => tab.currency)].map(([currency, group]) =>
    currencySpending(currency, group),
  );
}

/** A payment the viewer sent or received, with the ids that must not leave this module. */
interface ViewerPayment {
  id: number;
  tab: DashboardTab;
  other: DashboardParticipant;
  sentByViewer: boolean;
  amountCents: number;
  recordedAt: Date;
}

function viewerPayments({ tab, viewerId }: ComputedTab, filter: DashboardFilter): ViewerPayment[] {
  const byId = new Map(tab.participants.map((p) => [p.id, p]));
  return tab.payments.flatMap((payment) => {
    const sentByViewer = payment.fromParticipantId === viewerId;
    if (!sentByViewer && payment.toParticipantId !== viewerId) return [];
    if (!coversDay(filter, utcDay(payment.createdAt))) return [];
    const other = byId.get(sentByViewer ? payment.toParticipantId : payment.fromParticipantId);
    if (!other) return [];
    const { id, amountCents, createdAt: recordedAt } = payment;
    return [{ id, tab, other, sentByViewer, amountCents, recordedAt }];
  });
}

/** A linked account's current name wins over the one on the tab. */
function nameOf(participant: DashboardParticipant): string {
  return participant.displayName ?? participant.name;
}

/** One key per account across tabs, or per participant without one; never by name or email. */
function personKey({ id, userId }: DashboardParticipant): string {
  return userId == null ? `participant:${id}` : `account:${userId}`;
}

/** Describes people, adding usernames where linked accounts share a name. */
function personDescriber(payments: ViewerPayment[]) {
  const accountsByName = new Map<string, Set<number>>();
  for (const { other } of payments) {
    if (other.userId == null) continue;
    const accounts = accountsByName.get(nameOf(other)) ?? new Set();
    accountsByName.set(nameOf(other), accounts.add(other.userId));
  }
  return ({ other, tab }: ViewerPayment): DashboardPerson => {
    const name = nameOf(other);
    const linked = other.userId != null;
    const sharesName = linked && (accountsByName.get(name)?.size ?? 0) > 1;
    return {
      name,
      avatar: resolveAvatar({ userId: other.userId, avatar: other.avatar, name }),
      username: sharesName ? other.username : null,
      tabName: linked ? null : tab.name,
    };
  };
}

function peopleRows(
  payments: ViewerPayment[],
  describe: (payment: ViewerPayment) => DashboardPerson,
): PersonPayments[] {
  const totalIf = (group: ViewerPayment[], sentByViewer: boolean) =>
    group.reduce((sum, p) => sum + (p.sentByViewer === sentByViewer ? p.amountCents : 0), 0);
  const moved = (row: PersonPayments) => row.paidViewerCents + row.viewerPaidCents;
  return [...Map.groupBy(payments, ({ other }) => personKey(other)).values()]
    .map((group) => ({
      person: describe(group[0]),
      paidViewerCents: totalIf(group, false),
      viewerPaidCents: totalIf(group, true),
    }))
    .sort((a, b) => moved(b) - moved(a) || a.person.name.localeCompare(b.person.name, "en"));
}

function historyRows(
  payments: ViewerPayment[],
  describe: (payment: ViewerPayment) => DashboardPerson,
): HistoryPayment[] {
  return payments
    .toSorted((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime() || b.id - a.id)
    .map((payment) => ({
      person: describe(payment),
      sentByViewer: payment.sentByViewer,
      amountCents: payment.amountCents,
      tabName: payment.tab.name,
      shareToken: payment.tab.shareToken,
      recordedAt: payment.recordedAt,
    }));
}

/**
 * The viewer's own money across the tabs they're on. Every tab is rounded in
 * one pass over all its receipts, and the filter only picks from the result,
 * so each figure matches the tab's own page to the cent.
 */
export function buildDashboard({
  tabs,
  viewerUserId,
  defaultCurrency,
  filter,
}: {
  tabs: DashboardTab[];
  viewerUserId: number;
  /** The currency listed first when the viewer has amounts in it. */
  defaultCurrency: string;
  filter: DashboardFilter;
}): Dashboard {
  const order = byCurrency(defaultCurrency);
  const computed = tabs.toSorted(byRecency).flatMap((tab) => computeTab(tab, viewerUserId));
  const net = netPositions(computed).sort(order);
  if (filter.kind === "invalid") return { net, sections: null };

  const covered = filter.kind === "last" ? computed.slice(0, filter.count) : computed;
  const payments = covered.flatMap((tab) => viewerPayments(tab, filter));
  const describe = personDescriber(payments);
  const paymentsByCurrency = [...Map.groupBy(payments, ({ tab }) => tab.currency)]
    .map(([currency, group]) => ({ currency, group }))
    .sort(order);
  return {
    net,
    sections: {
      spending: spendingSections(covered, filter).sort(order),
      people: paymentsByCurrency.map(({ currency, group }) => ({
        currency,
        rows: peopleRows(group, describe),
      })),
      history: paymentsByCurrency.map(({ currency, group }) => ({
        currency,
        payments: historyRows(group, describe),
      })),
    },
  };
}
