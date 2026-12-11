import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import {
  Alert,
  AlertDescription,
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
import { updateProfileFn } from '../../features/account/server'
import { RecentlyViewedSection } from '../../features/catalog/components/recently-viewed'
import { addToast } from '../../stores/ui-store'

export const Route = createFileRoute('/account/')({
  head: () => ({
    meta: [{ title: 'Profile | My Account | NexCart' }],
  }),
  component: AccountProfilePage,
})

function AccountProfilePage() {
  const { session } = Route.useRouteContext()
  const router = useRouter()
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const form = useForm({
    defaultValues: {
      name: session.user.name,
      image: session.user.image ?? '',
    },
    onSubmit: async ({ value }) => {
      setErrorMsg(null)
      try {
        await updateProfileFn({
          data: {
            name: value.name,
            image: value.image,
          },
        })
        await router.invalidate()
        addToast({
          title: 'Profile updated',
          description: 'Your account details have been saved.',
          variant: 'success',
        })
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to update profile.',
        )
      }
    },
  })

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>Profile Information</CardTitle>
          <CardDescription>
            Update your display name and optional avatar image URL.
          </CardDescription>
        </CardHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            e.stopPropagation()
            void form.handleSubmit()
          }}
        >
          <CardContent className="space-y-4">
            {errorMsg ? (
              <Alert variant="destructive">
                <AlertDescription>{errorMsg}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="profile-email">Email</Label>
              <Input
                id="profile-email"
                type="email"
                value={session.user.email}
                disabled
              />
            </div>

            <form.Field name="name">
              {(field) => (
                <div className="space-y-2">
                  <Label htmlFor="profile-name">Full name</Label>
                  <Input
                    id="profile-name"
                    required
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                </div>
              )}
            </form.Field>

            <form.Field name="image">
              {(field) => (
                <div className="space-y-2">
                  <Label htmlFor="profile-image">Avatar URL (optional)</Label>
                  <Input
                    id="profile-image"
                    type="url"
                    placeholder="https://example.com/avatar.jpg"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                  />
                </div>
              )}
            </form.Field>
          </CardContent>

          <CardFooter>
            <form.Subscribe
              selector={(state) => [state.canSubmit, state.isSubmitting]}
            >
              {([canSubmit, isSubmitting]) => (
                <Button type="submit" disabled={!canSubmit || isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </Button>
              )}
            </form.Subscribe>
          </CardFooter>
        </form>
      </Card>

      <RecentlyViewedSection />
    </div>
  )
}
