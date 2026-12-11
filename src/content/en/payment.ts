/** Payment editor (record / edit / delete a payment on the event page). */
export const payment = {
  recordAPayment: "Record a payment",
  editPayment: "Edit payment",
  needsClaim: "Sign in and claim your participant on this tab before recording a payment.",
  fields: {
    from: "From",
    to: "To",
    senderLabel: "Sender",
    recipientLabel: "Recipient",
    pickPerson: "Pick a person…",
    amount: "Amount",
    note: "Note (optional)",
    noteLabel: "Note",
    notePlaceholder: "Venmo, cash, …",
  },
  errors: {
    amount: "Enter an amount greater than {zero}.",
    sender: "Pick who paid.",
    recipient: "Pick a recipient.",
  },
  deleteConfirm: "Delete this payment?",
  submit: "Record payment",
};
