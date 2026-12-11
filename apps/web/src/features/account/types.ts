export interface AddressItem {
  id: string
  label: string | null
  fullName: string
  line1: string
  line2: string | null
  city: string
  state: string | null
  postalCode: string
  country: string
  phone: string | null
  isDefaultShipping: boolean
  isDefaultBilling: boolean
}

export interface OrderHistoryRow {
  id: string
  orderNumber: string
  status: string
  currency: string
  totalCents: number
  itemCount: number
  paymentStatus: string | null
  createdAt: string
}
