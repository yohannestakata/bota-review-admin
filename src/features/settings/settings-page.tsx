import { useUrlFilters } from "@/hooks/use-url-filters"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { ApiKeys } from "./api-keys"
import { FailedJobs } from "./failed-jobs"
import { MealTimes } from "./meal-times"
import { SearchWords } from "./search-words"
import { TaxonomyEditor } from "./taxonomy-editor"

export function SettingsPage() {
  const { get, set } = useUrlFilters()
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col p-6">
      <Tabs
        value={get("tab", "lists")}
        onValueChange={(value) =>
          set("tab", value === "lists" ? "" : String(value))
        }
      >
        <TabsList variant="line">
          <TabsTrigger value="lists">Lists</TabsTrigger>
          <TabsTrigger value="meal-times">Meal times</TabsTrigger>
          <TabsTrigger value="search-words">Search words</TabsTrigger>
          <TabsTrigger value="jobs">Background jobs</TabsTrigger>
          <TabsTrigger value="api-keys">API keys</TabsTrigger>
        </TabsList>
        <TabsContent value="lists" className="pt-4">
          <TaxonomyEditor />
        </TabsContent>
        <TabsContent value="meal-times" className="pt-4">
          <MealTimes />
        </TabsContent>
        <TabsContent value="search-words" className="pt-4">
          <SearchWords />
        </TabsContent>
        <TabsContent value="jobs" className="pt-4">
          <FailedJobs />
        </TabsContent>
        <TabsContent value="api-keys" className="pt-4">
          <ApiKeys />
        </TabsContent>
      </Tabs>
    </div>
  )
}
