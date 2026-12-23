<script setup lang="ts">
import {
  ref,
  shallowRef,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
} from 'vue'

import {
  EditorState,
  Compartment,
} from '@codemirror/state'

import {
  EditorView,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
} from '@codemirror/view'

import {
  json,
  jsonParseLinter,
} from '@codemirror/lang-json'

import {
  foldAll,
  unfoldAll,
  foldGutter,
  foldKeymap,
  syntaxTree,
} from '@codemirror/language'

import {
  search,
  openSearchPanel,
  searchKeymap,
} from '@codemirror/search'

import {
  linter,
  lintGutter,
} from '@codemirror/lint'

import {
  history,
  historyKeymap,
  defaultKeymap,
} from '@codemirror/commands'

import {
  unifiedMergeView,
} from '@codemirror/merge'

import {
  diffChars,
  diffWordsWithSpace,
  diffLines,
  diffJson,
} from 'diff'

import type { SyntaxNode } from '@lezer/common'

// ----------------------------------
// 1. TYPES
// ----------------------------------

interface StructureItem {
  id: number
  name: string
  type: string
  depth: number
  offset: number
}

type DiffType =
  | 'character'
  | 'word'
  | 'line'
  | 'json'
  | 'inline'

interface DiffPart {
  value: string
  added?: boolean
  removed?: boolean
}

// ----------------------------------
// 2. SAMPLE JSON
// ----------------------------------

const jsonData = ref(
  JSON.stringify(
    {
      name: 'Vikram',
      role: 'Developer',
      description: 'vikram king',
      skills: ['HTML', 'CSS', 'JavaScript'],
      active: true,
      address: {
        city: 'Hyderabad',
        country: 'India',
      },
    },
    null,
    2,
  ),
)

// ----------------------------------
// 3. EDITOR STATE
// ----------------------------------

const editorContainer = ref<HTMLElement | null>(null)

const editorView = shallowRef<EditorView | null>(null)

const isReadOnly = ref(false)
const isWrapped = ref(true)
const showLineNumbers = ref(true)

const isValidJson = ref(true)
const statusMessage = ref('')

const structureItems = ref<StructureItem[]>([])

// ----------------------------------
// 4. DIFF STATE
// ----------------------------------

const originalJson = ref(jsonData.value)

const selectedDiffType = ref<DiffType>('word')

const diffResult = ref<DiffPart[]>([])

const showDiff = ref(false)
const showInlineDiff = ref(false)

const diffError = ref('')

const diffOptions = [
  { title: 'Character Diff', value: 'character' },
  { title: 'Word Diff', value: 'word' },
  { title: 'Line Diff', value: 'line' },
  { title: 'JSON Diff', value: 'json' },
  { title: 'Inline Diff', value: 'inline' },
]

// ----------------------------------
// 5. COMPARTMENTS
// ----------------------------------

const readOnlyCompartment = new Compartment()

const wrapCompartment = new Compartment()

const lineNumbersCompartment = new Compartment()

// Used to enable or disable native inline diff
const diffCompartment = new Compartment()

// ----------------------------------
// 6. EDITOR EXTENSIONS
// ----------------------------------

const extensions = [
  json(),

  search(),

  history(),

  keymap.of([
    ...defaultKeymap,
    ...historyKeymap,
    ...searchKeymap,
    ...foldKeymap,
  ]),

  foldGutter(),

  highlightActiveLine(),

  highlightActiveLineGutter(),

  linter(jsonParseLinter()),

  lintGutter(),

  readOnlyCompartment.of(
    EditorState.readOnly.of(false),
  ),

  wrapCompartment.of(
    EditorView.lineWrapping,
  ),

  lineNumbersCompartment.of(
    lineNumbers(),
  ),

  // Initially, inline diff is disabled
  diffCompartment.of([]),

  EditorView.updateListener.of((update) => {
    if (update.docChanged) {
      jsonData.value = update.state.doc.toString()
    }
  }),
]

// ----------------------------------
// 7. INITIALIZE EDITOR
// ----------------------------------

onMounted(() => {
  if (!editorContainer.value) return

  const state = EditorState.create({
    doc: jsonData.value,
    extensions,
  })

  editorView.value = new EditorView({
    state,
    parent: editorContainer.value,
  })

  validateJson()
  buildStructure()
})

// ----------------------------------
// 8. CLEANUP
// ----------------------------------

let structureTimer:
  | ReturnType<typeof setTimeout>
  | undefined

onBeforeUnmount(() => {
  clearTimeout(structureTimer)

  editorView.value?.destroy()
  editorView.value = null
})

// ----------------------------------
// 9. DISABLE INLINE DIFF
// ----------------------------------

const disableInlineDiff = () => {
  const view = editorView.value
  if (!view) return

  view.dispatch({
    effects: diffCompartment.reconfigure([]),
  })

  showInlineDiff.value = false
}

// ----------------------------------
// 10. ENABLE INLINE DIFF
// ----------------------------------

const enableInlineDiff = () => {
  const view = editorView.value
  if (!view) return

  view.dispatch({
    effects: diffCompartment.reconfigure(
      unifiedMergeView({
        original: originalJson.value,
        highlightChanges: true,
        gutter: true,
        mergeControls: false,
        allowInlineDiffs: true,
      }),
    ),
  })

  showInlineDiff.value = true
}

// ----------------------------------
// 11. SAVE ORIGINAL JSON
// ----------------------------------

const saveOriginalJson = () => {
  const view = editorView.value
  if (!view) return

  if (!isValidJson.value) {
    statusMessage.value =
      'Fix invalid JSON before saving original'
    return
  }

  disableInlineDiff()

  originalJson.value = view.state.doc.toString()

  diffResult.value = []
  showDiff.value = false
  diffError.value = ''

  statusMessage.value =
    'Original JSON saved successfully'
}

// ----------------------------------
// 12. COMPARE JSON
// ----------------------------------

const compareJson = () => {
  const view = editorView.value
  if (!view) return

  const oldText = originalJson.value
  const newText = view.state.doc.toString()

  diffError.value = ''
  diffResult.value = []
  showDiff.value = false

  // Remove previous native diff decorations
  disableInlineDiff()

  try {
    switch (selectedDiffType.value) {
      case 'character':
        diffResult.value = diffChars(
          oldText,
          newText,
        )
        break

      case 'word':
        diffResult.value = diffWordsWithSpace(
          oldText,
          newText,
        )
        break

      case 'line':
        diffResult.value = diffLines(
          oldText,
          newText,
        )
        break

      case 'json': {
        const oldJson = JSON.parse(oldText)
        const newJson = JSON.parse(newText)

        diffResult.value = diffJson(
          oldJson,
          newJson,
        )

        break
      }

      case 'inline':
        enableInlineDiff()

        statusMessage.value =
          'Inline differences displayed in editor'

        return
    }

    showDiff.value = true

    statusMessage.value =
      'Comparison completed successfully'

  } catch (error) {
    diffError.value =
      error instanceof Error
        ? error.message
        : 'Comparison failed'

    statusMessage.value =
      'Unable to compare JSON'
  }
}

// ----------------------------------
// 13. RESET TO ORIGINAL
// ----------------------------------

const resetToOriginal = () => {
  const view = editorView.value
  if (!view) return

  if (isReadOnly.value) {
    statusMessage.value =
      'Disable read-only mode before resetting'
    return
  }

  disableInlineDiff()

  view.dispatch({
    changes: {
      from: 0,
      to: view.state.doc.length,
      insert: originalJson.value,
    },
  })

  diffResult.value = []
  showDiff.value = false
  diffError.value = ''

  statusMessage.value =
    'Original JSON restored'
}

// ----------------------------------
// 14. FIND AND REPLACE
// ----------------------------------

const findText = () => {
  const view = editorView.value
  if (!view) return

  openSearchPanel(view)
}

// ----------------------------------
// 15. FIND IN SELECTION
// ----------------------------------

const findInSelection = () => {
  const view = editorView.value
  if (!view) return

  const selection = view.state.selection.main

  if (selection.empty) {
    statusMessage.value =
      'Select a range of text first'
    return
  }

  openSearchPanel(view)

  statusMessage.value =
    'Enable selection scope in the search panel'
}

// ----------------------------------
// 16. COLLAPSE ALL
// ----------------------------------

const collapseAll = () => {
  const view = editorView.value
  if (!view) return

  foldAll(view)
  view.focus()
}

// ----------------------------------
// 17. EXPAND ALL
// ----------------------------------

const expandAll = () => {
  const view = editorView.value
  if (!view) return

  unfoldAll(view)
  view.focus()
}

// ----------------------------------
// 18. TOGGLE WRAPPING
// ----------------------------------

const toggleWrap = () => {
  const view = editorView.value
  if (!view) return

  isWrapped.value = !isWrapped.value

  view.dispatch({
    effects: wrapCompartment.reconfigure(
      isWrapped.value
        ? EditorView.lineWrapping
        : [],
    ),
  })
}

// ----------------------------------
// 19. TOGGLE READ ONLY
// ----------------------------------

const toggleReadOnly = () => {
  const view = editorView.value
  if (!view) return

  isReadOnly.value = !isReadOnly.value

  view.dispatch({
    effects: readOnlyCompartment.reconfigure(
      EditorState.readOnly.of(isReadOnly.value),
    ),
  })
}

// ----------------------------------
// 20. TOGGLE LINE NUMBERS
// ----------------------------------

const toggleLineNumbers = () => {
  const view = editorView.value
  if (!view) return

  showLineNumbers.value = !showLineNumbers.value

  view.dispatch({
    effects: lineNumbersCompartment.reconfigure(
      showLineNumbers.value
        ? lineNumbers()
        : [],
    ),
  })
}

// ----------------------------------
// 21. FORMAT JSON
// ----------------------------------

const formatJson = () => {
  const view = editorView.value
  if (!view) return

  if (isReadOnly.value) {
    statusMessage.value =
      'Disable read-only mode first'
    return
  }

  try {
    const formatted = JSON.stringify(
      JSON.parse(view.state.doc.toString()),
      null,
      2,
    )

    view.dispatch({
      changes: {
        from: 0,
        to: view.state.doc.length,
        insert: formatted,
      },
    })

    statusMessage.value =
      'JSON formatted successfully'
  } catch {
    statusMessage.value =
      'Cannot format invalid JSON'
  }
}

// ----------------------------------
// 22. COPY JSON
// ----------------------------------

const copyJson = async () => {
  try {
    await navigator.clipboard.writeText(
      jsonData.value,
    )

    statusMessage.value =
      'JSON copied successfully'
  } catch {
    statusMessage.value =
      'Unable to copy JSON'
  }
}

// ----------------------------------
// 23. DOWNLOAD JSON
// ----------------------------------

const downloadJson = () => {
  const blob = new Blob(
    [jsonData.value],
    { type: 'application/json' },
  )

  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')

  link.href = url
  link.download = 'data.json'

  document.body.appendChild(link)
  link.click()
  link.remove()

  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1000)

  statusMessage.value = 'JSON downloaded'
}

// ----------------------------------
// 24. GET VALUE TYPE
// ----------------------------------

const getType = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `${value.length} items`
  }

  if (value === null) {
    return 'null'
  }

  if (typeof value === 'object') {
    return `${Object.keys(value).length} keys`
  }

  return typeof value
}

// ----------------------------------
// 25. GET NODE TYPE
// ----------------------------------

const getNodeType = (node: SyntaxNode): string => {
  const view = editorView.value
  if (!view) return ''

  const text = view.state.doc.sliceString(
    node.from,
    node.to,
  )

  try {
    return getType(JSON.parse(text))
  } catch {
    return node.name.toLowerCase()
  }
}

// ----------------------------------
// 26. BUILD JSON STRUCTURE
// ----------------------------------

const buildStructure = () => {
  const view = editorView.value
  if (!view) return

  if (!isValidJson.value) {
    structureItems.value = []
    return
  }

  const items: StructureItem[] = []

  const tree = syntaxTree(view.state)
  const doc = view.state.doc

  const visit = (
    node: SyntaxNode,
    depth: number,
  ) => {
    if (node.name === 'Object') {
      let property = node.firstChild

      while (property) {
        if (property.name === 'Property') {
          const keyNode = property.firstChild

          let valueNode = keyNode?.nextSibling

          while (
            valueNode &&
            (
              valueNode.name === ':' ||
              valueNode.name === '⚠'
            )
          ) {
            valueNode = valueNode.nextSibling
          }

          if (keyNode && valueNode) {
            const rawKey = doc.sliceString(
              keyNode.from,
              keyNode.to,
            )

            let key = rawKey

            try {
              key = JSON.parse(rawKey)
            } catch {
              // Keep original key
            }

            items.push({
              id: items.length,
              name: String(key),
              type: getNodeType(valueNode),
              depth,
              offset: keyNode.from,
            })

            if (
              valueNode.name === 'Object' ||
              valueNode.name === 'Array'
            ) {
              visit(valueNode, depth + 1)
            }
          }
        }

        property = property.nextSibling
      }
    }

    if (node.name === 'Array') {
     return
    }
  }

  let root = tree.topNode.firstChild

  while (
    root &&
    root.name !== 'Object' &&
    root.name !== 'Array'
  ) {
    root = root.nextSibling
  }

  if (root) {
    visit(root, 0)
  }

  structureItems.value = items
}

// ----------------------------------
// 27. JUMP TO PROPERTY
// ----------------------------------

const jumpToProperty = (
  item: StructureItem,
) => {
  const view = editorView.value
  if (!view) return

  unfoldAll(view)

  view.dispatch({
    selection: {
      anchor: item.offset,
    },
    scrollIntoView: true,
  })

  view.focus()
}

// ----------------------------------
// 28. VALIDATE JSON
// ----------------------------------

const validateJson = () => {
  try {
    JSON.parse(jsonData.value)
    isValidJson.value = true
  } catch {
    isValidJson.value = false
  }
}

// ----------------------------------
// 29. WATCH JSON CHANGES
// ----------------------------------

watch(jsonData, () => {
  validateJson()

  clearTimeout(structureTimer)

  if (!isValidJson.value) {
    structureItems.value = []
    return
  }

  structureTimer = setTimeout(() => {
    buildStructure()
  }, 300)
})

// ----------------------------------
// 30. STRUCTURE COUNT
// ----------------------------------

const propertyCount = computed(
  () => structureItems.value.length,
)

// ----------------------------------
// 31. HAS CHANGES
// ----------------------------------

const hasChanges = computed(
  () => jsonData.value !== originalJson.value,
)
</script>

<template>
  <v-container fluid class="pa-4">

    <h2 class="mb-4">
      CodeMirror JSON Editor
    </h2>

    <!-- DIFF TOOLBAR -->
    <v-card class="mb-4">
      <v-card-title>
        Review JSON Changes
      </v-card-title>

      <v-card-text>
        <div class="toolbar">

          <v-btn
            color="primary"
            size="small"
            @click="saveOriginalJson"
          >
            Save Original
          </v-btn>

          <v-select
            v-model="selectedDiffType"
            :items="diffOptions"
            label="Diff Type"
            variant="outlined"
            density="compact"
            hide-details
            class="diff-select"
          />

          <v-btn
            color="success"
            size="small"
            @click="compareJson"
          >
            Compare
          </v-btn>

          <v-btn
            color="warning"
            size="small"
            :disabled="!hasChanges || isReadOnly"
            @click="resetToOriginal"
          >
            Reset
          </v-btn>

          <v-btn
            v-if="showInlineDiff"
            size="small"
            @click="disableInlineDiff"
          >
            Close Diff
          </v-btn>

        </div>

        <div class="mt-3">
          <v-chip
            :color="hasChanges ? 'warning' : 'success'"
            size="small"
          >
            {{
              hasChanges
                ? 'Unsaved changes detected'
                : 'No changes'
            }}
          </v-chip>
        </div>

      </v-card-text>
    </v-card>

    <!-- EXISTING TOOLBAR -->
    <div class="toolbar mb-4">

      <v-btn size="small" @click="findText">
        Find / Replace
      </v-btn>

      <v-btn size="small" @click="findInSelection">
        Find Selection
      </v-btn>

      <v-btn size="small" @click="collapseAll">
        Collapse All
      </v-btn>

      <v-btn size="small" @click="expandAll">
        Expand All
      </v-btn>

      <v-btn size="small" @click="toggleWrap">
        Wrap: {{ isWrapped ? 'On' : 'Off' }}
      </v-btn>

      <v-btn size="small" @click="copyJson">
        Copy
      </v-btn>

      <v-btn size="small" @click="downloadJson">
        Download
      </v-btn>

      <v-btn size="small" @click="formatJson">
        Format JSON
      </v-btn>

      <v-btn size="small" @click="toggleReadOnly">
        {{
          isReadOnly
            ? 'Enable Editing'
            : 'Read Only'
        }}
      </v-btn>

      <v-btn
        size="small"
        @click="toggleLineNumbers"
      >
        Lines:
        {{ showLineNumbers ? 'On' : 'Off' }}
      </v-btn>

    </div>

    <!-- JSON VALIDATION -->
    <v-alert
      :type="isValidJson ? 'success' : 'error'"
      variant="tonal"
      density="compact"
      class="mb-3"
    >
      {{
        isValidJson
          ? 'Valid JSON'
          : 'Invalid JSON'
      }}
    </v-alert>

    <!-- STATUS -->
    <v-alert
      v-if="statusMessage"
      type="info"
      variant="tonal"
      density="compact"
      closable
      class="mb-3"
      @click:close="statusMessage = ''"
    >
      {{ statusMessage }}
    </v-alert>

    <!-- EDITOR + STRUCTURE -->
    <v-row>

      <!-- CODEMIRROR EDITOR -->
      <v-col cols="12" md="9">
        <v-card class="editor-card">

          <div
            ref="editorContainer"
            class="codemirror-container"
          ></div>

        </v-card>
      </v-col>

      <!-- JSON STRUCTURE -->
      <v-col cols="12" md="3">
        <v-card class="structure-card">

          <v-card-title>
            JSON Structure
          </v-card-title>

          <v-card-subtitle>
            {{ propertyCount }} entries
          </v-card-subtitle>

          <v-divider class="my-2" />

          <v-list
            density="compact"
            class="structure-list"
          >

            <v-list-item
              v-for="item in structureItems"
              :key="item.id"
              :style="{
                paddingLeft:
                  `${8 + item.depth * 16}px`,
              }"
              @click="jumpToProperty(item)"
            >

              <v-list-item-title>
                {{ item.name }}
              </v-list-item-title>

              <template #append>
                <v-chip
                  size="x-small"
                  variant="text"
                  color="grey"
                >
                  {{ item.type }}
                </v-chip>
              </template>

            </v-list-item>

            <v-alert
              v-if="structureItems.length === 0"
              type="warning"
              variant="tonal"
              density="compact"
            >
              No valid JSON structure
            </v-alert>

          </v-list>
        </v-card>
      </v-col>

    </v-row>

    <!-- DIFF ERROR -->
    <v-alert
      v-if="diffError"
      type="error"
      variant="tonal"
      class="mt-4"
    >
      {{ diffError }}
    </v-alert>

    <!-- TEXT DIFF RESULTS -->
    <v-card
      v-if="showDiff"
      class="mt-4"
    >

      <v-card-title>
        {{ selectedDiffType.toUpperCase() }}
        Diff Result
      </v-card-title>

      <v-divider />

      <v-card-text>

        <div class="diff-result">

          <span
            v-for="(part, index) in diffResult"
            :key="index"
            :class="{
              'diff-added': part.added,
              'diff-removed': part.removed,
            }"
          >{{ part.value }}</span>

        </div>

        <div class="diff-legend mt-3">

          <span class="legend-added">
            Added
          </span>

          <span class="legend-removed">
            Removed
          </span>

          <span>
            Unchanged text has no highlight
          </span>

        </div>

      </v-card-text>
    </v-card>

    <!-- INLINE DIFF INFORMATION -->
    <v-alert
      v-if="showInlineDiff"
      type="info"
      variant="tonal"
      class="mt-4"
    >
      Inline Diff is active.

      Added and removed content is highlighted
      directly inside the CodeMirror editor.
    </v-alert>

  </v-container>
</template>

<style scoped>
/* TOOLBAR */

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

/* DIFF DROPDOWN */

.diff-select {
  min-width: 200px;
  max-width: 250px;
  flex: 1 1 200px;
}

/* EDITOR */

.editor-card {
  border: 1px solid #ccc;
  border-radius: 8px;
  overflow: hidden;
}

.codemirror-container {
  height: 600px;
  overflow: hidden;
}

.codemirror-container :deep(.cm-editor) {
  height: 100%;
}

.codemirror-container :deep(.cm-scroller) {
  overflow: auto;
}

/* JSON STRUCTURE */

.structure-card {
  height: 600px;
  overflow: hidden;
}

.structure-list {
  max-height: 510px;
  overflow-y: auto;
}

.structure-list :deep(.v-list-item) {
  cursor: pointer;
}

.structure-list :deep(.v-list-item:hover) {
  background-color: rgba(
    100,
    100,
    100,
    0.1
  );
}

/* DIFF RESULT */

.diff-result {
  padding: 16px;

  background-color: #f5f5f5;
  color: #222;

  border: 1px solid #ddd;
  border-radius: 8px;

  font-family: Consolas, monospace;
  font-size: 14px;

  white-space: pre-wrap;
  overflow-wrap: anywhere;

  line-height: 1.8;
}

/* ADDED TEXT */

.diff-added {
  background-color: #b9f6ca;
  color: #14532d;
}

/* REMOVED TEXT */

.diff-removed {
  background-color: #ffcdd2;
  color: #991b1b;
  text-decoration: line-through;
}

/* DIFF LEGEND */

.diff-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 12px;
}

.legend-added {
  background-color: #b9f6ca;
  color: #14532d;
  padding: 4px 8px;
}

.legend-removed {
  background-color: #ffcdd2;
  color: #991b1b;
  padding: 4px 8px;
}
</style>
