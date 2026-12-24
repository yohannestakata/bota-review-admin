import { createBrowserRouter } from "react-router"

import { RoleLayout } from "@/app/app-layout"
import { AuthGate } from "@/app/auth-gate"
import { InboxPage } from "@/features/inbox/inbox-page"
import { ErrorPage } from "@/pages/error-page"
import { NotFoundPage } from "@/pages/not-found-page"

// Inbox is the landing page and ships in the main bundle; every other page
// loads on first visit.
export const router = createBrowserRouter([
  {
    element: <AuthGate />,
    errorElement: <ErrorPage />,
    children: [
      {
        element: <RoleLayout />,
        children: [
          {
            errorElement: <ErrorPage />,
            children: [
              { index: true, element: <InboxPage /> },
              {
                path: "featured",
                lazy: () =>
                  import("@/features/featured/featured-page").then((m) => ({
                    Component: m.FeaturedPage,
                  })),
              },
              {
                path: "growth",
                lazy: () =>
                  import("@/features/growth/growth-page").then((m) => ({
                    Component: m.GrowthPage,
                  })),
              },
              {
                path: "places",
                lazy: () =>
                  import("@/features/places/places-page").then((m) => ({
                    Component: m.PlacesPage,
                  })),
              },
              {
                path: "places/:id",
                lazy: () =>
                  import("@/features/places/place-page").then((m) => ({
                    Component: m.PlacePage,
                  })),
              },
              {
                path: "sheet",
                lazy: () =>
                  import("@/features/sheet/sheet-page").then((m) => ({
                    Component: m.SheetPage,
                  })),
              },
              {
                path: "friday-review",
                lazy: () =>
                  import("@/features/friday-note/friday-note-page").then(
                    (m) => ({ Component: m.FridayNotePage })
                  ),
              },
              {
                path: "fix",
                lazy: () =>
                  import("@/features/fix/fix-page").then((m) => ({
                    Component: m.FixPage,
                  })),
              },
              {
                path: "needs-cuisine",
                lazy: () =>
                  import("@/features/needs-cuisine/needs-cuisine-page").then(
                    (m) => ({ Component: m.NeedsCuisinePage })
                  ),
              },
              {
                path: "suggested-tags",
                lazy: () =>
                  import("@/features/suggested-tags/suggested-tags-page").then(
                    (m) => ({ Component: m.SuggestedTagsPage })
                  ),
              },
              {
                path: "menu-imports",
                lazy: () =>
                  import("@/features/menu-imports/menu-imports-page").then(
                    (m) => ({ Component: m.MenuImportsPage })
                  ),
              },
              {
                path: "collections",
                lazy: () =>
                  import("@/features/collections/collections-page").then(
                    (m) => ({ Component: m.CollectionsPage })
                  ),
              },
              {
                path: "collections/:id",
                lazy: () =>
                  import("@/features/collections/collection-page").then(
                    (m) => ({ Component: m.CollectionPage })
                  ),
              },
              {
                path: "people",
                lazy: () =>
                  import("@/features/people/people-page").then((m) => ({
                    Component: m.PeoplePage,
                  })),
              },
              {
                path: "settings",
                lazy: () =>
                  import("@/features/settings/settings-page").then((m) => ({
                    Component: m.SettingsPage,
                  })),
              },
              { path: "*", element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
])
