import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { MapPin, Plus, Trash2 } from 'lucide-react'
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from '@nexcart/ui'
import {
  ADDRESSES_QUERY_KEY,
  addressesQueryOptions,
} from '../../features/account/queries'
import {
  deleteAddressFn,
  saveAddressFn,
  setDefaultAddressFn,
} from '../../features/account/server'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/account/addresses')({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(addressesQueryOptions())
  },
  head: () => ({
    meta: [{ title: 'Address Book | My Account | NexCart' }],
  }),
  component: AccountAddressesPage,
})

function AccountAddressesPage() {
  const { data: addresses = [] } = useQuery(addressesQueryOptions())
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAddressFn({ data: { id } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ADDRESSES_QUERY_KEY })
      addToast({ title: 'Address removed' })
    },
  })

  const defaultMutation = useMutation({
    mutationFn: (id: string) => setDefaultAddressFn({ data: { id } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ADDRESSES_QUERY_KEY })
      addToast({ title: 'Default shipping address updated', variant: 'success' })
    },
  })

  const form = useForm({
    defaultValues: {
      label: 'Home',
      fullName: '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      postalCode: '',
      country: 'US',
      phone: '',
      isDefaultShipping: true,
    },
    onSubmit: async ({ value }) => {
      setFormError(null)
      try {
        await saveAddressFn({ data: value })
        await queryClient.invalidateQueries({ queryKey: ADDRESSES_QUERY_KEY })
        form.reset()
        setShowForm(false)
        addToast({
          title: 'Address saved',
          description: 'You can now select this address during checkout.',
          variant: 'success',
        })
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'Unable to save address.',
        )
      }
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Address Book</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Save shipping addresses for faster one-click checkout.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => setShowForm((prev) => !prev)}
        >
          <Plus className="h-4 w-4" />
          {showForm ? 'Cancel' : 'Add Address'}
        </Button>
      </div>

      {showForm ? (
        <Card>
          <CardHeader>
            <CardTitle>New Shipping Address</CardTitle>
            <CardDescription>
              All fields marked required are needed for delivery.
            </CardDescription>
          </CardHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              e.stopPropagation()
              void form.handleSubmit()
            }}
          >
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {formError ? (
                <Alert variant="destructive" className="sm:col-span-2">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              ) : null}

              <form.Field name="label">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="addr-label">Label</Label>
                    <Input
                      id="addr-label"
                      placeholder="Home, Office..."
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="fullName">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="addr-name">Full name</Label>
                    <Input
                      id="addr-name"
                      required
                      placeholder="Alex Morgan"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="line1">
                {(field) => (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="addr-line1">Street address</Label>
                    <Input
                      id="addr-line1"
                      required
                      placeholder="123 Market St"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="line2">
                {(field) => (
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="addr-line2">Apt / Suite (optional)</Label>
                    <Input
                      id="addr-line2"
                      placeholder="Apt 4B"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="city">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="addr-city">City</Label>
                    <Input
                      id="addr-city"
                      required
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="state">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="addr-state">State / Province</Label>
                    <Input
                      id="addr-state"
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="postalCode">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="addr-postal">Postal code</Label>
                    <Input
                      id="addr-postal"
                      required
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="country">
                {(field) => (
                  <div className="space-y-2">
                    <Label htmlFor="addr-country">Country</Label>
                    <Input
                      id="addr-country"
                      required
                      value={field.state.value}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                  </div>
                )}
              </form.Field>

              <form.Field name="isDefaultShipping">
                {(field) => (
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={field.state.value}
                      onChange={(e) => field.handleChange(e.target.checked)}
                      className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
                    />
                    Set as default shipping address
                  </label>
                )}
              </form.Field>
            </CardContent>
            <CardFooter>
              <form.Subscribe
                selector={(state) => [state.canSubmit, state.isSubmitting]}
              >
                {([canSubmit, isSubmitting]) => (
                  <Button type="submit" disabled={!canSubmit || isSubmitting}>
                    {isSubmitting ? 'Saving...' : 'Save Address'}
                  </Button>
                )}
              </form.Subscribe>
            </CardFooter>
          </form>
        </Card>
      ) : null}

      {addresses.length === 0 ? (
        <Card className="p-10 text-center">
          <MapPin className="mx-auto h-8 w-8 text-zinc-400" />
          <p className="mt-3 text-sm font-medium">No saved addresses yet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Add an address to pre-fill checkout automatically.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses.map((addr) => (
            <Card key={addr.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    {addr.label ?? 'Address'}
                  </CardTitle>
                  {addr.isDefaultShipping ? (
                    <Badge variant="success">Default</Badge>
                  ) : null}
                </div>
                <CardDescription>{addr.fullName}</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-zinc-600 dark:text-zinc-400">
                <p>{addr.line1}</p>
                {addr.line2 ? <p>{addr.line2}</p> : null}
                <p>
                  {addr.city}
                  {addr.state ? `, ${addr.state}` : ''} {addr.postalCode}
                </p>
                <p>{addr.country}</p>
              </CardContent>
              <CardFooter className="flex justify-between gap-2 pt-2">
                {!addr.isDefaultShipping ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={defaultMutation.isPending}
                    onClick={() => defaultMutation.mutate(addr.id)}
                  >
                    Set as default
                  </Button>
                ) : (
                  <span />
                )}
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Delete address"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(addr.id)}
                >
                  <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-600" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
