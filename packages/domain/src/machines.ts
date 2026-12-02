export const tableStates = ['free', 'reserved', 'seated', 'ordered', 'served', 'bill_requested', 'paid', 'cleaning'] as const
export type TableState = (typeof tableStates)[number]

export const orderItemStates = ['draft', 'pending_approval', 'rejected', 'held', 'sent', 'preparing', 'ready', 'served', 'voided'] as const

export const billStates = ['open', 'requested', 'partially_paid', 'paid', 'synced'] as const
