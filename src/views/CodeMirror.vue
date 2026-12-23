<script setup lang="ts">
import {
  ref,
  shallowRef,
  computed,
  watch,
  onMounted,
  onBeforeUnmount,
} from 'vue'

import { EditorState, Compartment } from '@codemirror/state'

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

// ----------------------------------
// 2. SAMPLE JSON
// ----------------------------------

const jsonData = ref(
  JSON.stringify(
    {
      name: 'Vikram',
      role: 'Developer',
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

// Dynamic editor configuration
const readOnlyCompartment = new Compartment()
const wrapCompartment = new Compartment()
const lineNumbersCompartment = new Compartment()

// ----------------------------------
// 4. EXTENSIONS
// ----------------------------------

const extensions = [
  // JSON language
  json(),

  // Search and replace
  search(),

  // Undo and redo
  history(),

  // Keyboard shortcuts
  keymap.of([
    ...defaultKeymap,
    ...historyKeymap,
    ...searchKeymap,
    ...foldKeymap,
  ]),

  // Code folding
  foldGutter(),

  // Active line highlighting
  highlightActiveLine(),
  highlightActiveLineGutter(),

  // JSON validation
  linter(jsonParseLinter()),
  lintGutter(),

  // Read-only mode
  readOnlyCompartment.of(
    EditorState.readOnly.of(false),
  ),

  // Line wrapping
  wrapCompartment.of(
    EditorView.lineWrapping,
  ),

  // Line numbers
  lineNumbersCompartment.of(
    lineNumbers(),
  ),

  // Listen for document changes
  EditorView.updateListener.of((update) => {
    if (update.docChanged) {
      jsonData.value = update.state.doc.toString()
    }
  }),
]

// ----------------------------------
// 5. INITIALIZE EDITOR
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
// 6. DESTROY EDITOR
// ----------------------------------

onBeforeUnmount(() => {
  editorView.value?.destroy()
  editorView.value = null
})

// ----------------------------------
// 7. FIND AND REPLACE
// ----------------------------------

const findText = () => {
  const view = editorView.value
  if (!view) return

  openSearchPanel(view)
}

// ----------------------------------
// 8. FIND IN SELECTION
// ----------------------------------

const findInSelection = () => {
  const view = editorView.value
  if (!view) return

  const selection = view.state.selection.main

  if (selection.empty) {
    statusMessage.value = 'Select a range of text first'
    return
  }

  // Open the search panel with the selection intact.
  // Enable "selection scope" in the search panel
  // to restrict matches to this selected range.
  openSearchPanel(view)

  statusMessage.value =
    'Enable selection scope in the search panel'
}

// ----------------------------------
// 9. COLLAPSE ALL
// ----------------------------------

const collapseAll = () => {
  const view = editorView.value
  if (!view) return

  foldAll(view)
  view.focus()
}

// ----------------------------------
// 10. EXPAND ALL
// ----------------------------------

const expandAll = () => {
  const view = editorView.value
  if (!view) return

  unfoldAll(view)
  view.focus()
}

// ----------------------------------
// 11. TOGGLE WRAPPING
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
// 12. TOGGLE READ-ONLY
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
// 13. TOGGLE LINE NUMBERS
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
// 14. FORMAT JSON
// ----------------------------------

const formatJson = () => {
  const view = editorView.value
  if (!view) return

  if (isReadOnly.value) {
    statusMessage.value = 'Disable read-only mode first'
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

    statusMessage.value = 'JSON formatted successfully'
  } catch {
    statusMessage.value = 'Cannot format invalid JSON'
  }
}

// ----------------------------------
// 15. COPY JSON
// ----------------------------------

const copyJson = async () => {
  try {
    await navigator.clipboard.writeText(jsonData.value)

    statusMessage.value = 'JSON copied successfully'
  } catch {
    statusMessage.value = 'Unable to copy JSON'
  }
}

// ----------------------------------
// 16. DOWNLOAD JSON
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

  setTimeout(() => URL.revokeObjectURL(url), 1000)

  statusMessage.value = 'JSON downloaded'
}

// ----------------------------------
// 17. GET VALUE TYPE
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
// 18. GET NODE TYPE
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
// 19. BUILD JSON STRUCTURE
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

  const visit = (node: SyntaxNode, depth: number) => {

    // OBJECT
    if (node.name === 'Object') {
      let property = node.firstChild

      while (property) {
        if (property.name === 'Property') {

          const keyNode = property.firstChild

          let valueNode = keyNode?.nextSibling

          // Skip punctuation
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
              // Keep raw key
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

    // ARRAY
    if (node.name === 'Array') {
      let child = node.firstChild
      let index = 0

      while (child) {
        if (
          child.name !== '[' &&
          child.name !== ']' &&
          child.name !== ','
        ) {

          items.push({
            id: items.length,
            name: `[${index}]`,
            type: getNodeType(child),
            depth,
            offset: child.from,
          })

          if (
            child.name === 'Object' ||
            child.name === 'Array'
          ) {
            visit(child, depth + 1)
          }

          index++
        }

        child = child.nextSibling
      }
    }
  }

  // Find the root JSON object or array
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
// 20. CLICK TO JUMP
// ----------------------------------

const jumpToProperty = (item: StructureItem) => {
  const view = editorView.value
  if (!view) return

  // Expand folded sections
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
// 21. VALIDATE JSON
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
// 22. WATCH JSON CHANGES
// ----------------------------------

let structureTimer: ReturnType<typeof setTimeout> | undefined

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

onBeforeUnmount(() => {
  clearTimeout(structureTimer)
})

// ----------------------------------
// 23. STRUCTURE COUNT
// ----------------------------------

const propertyCount = computed(
  () => structureItems.value.length,
)
</script>

<template>
  <v-container fluid class="pa-4">

    <h2 class="mb-4">
      CodeMirror JSON Editor
    </h2>

    <!-- TOOLBAR -->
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
        {{ isReadOnly ? 'Enable Editing' : 'Read Only' }}
      </v-btn>

      <v-btn size="small" @click="toggleLineNumbers">
        Lines: {{ showLineNumbers ? 'On' : 'Off' }}
      </v-btn>

    </div>

    <!-- VALIDATION STATUS -->
    <v-alert
      :type="isValidJson ? 'success' : 'error'"
      variant="tonal"
      density="compact"
      class="mb-3"
    >
      {{ isValidJson ? 'Valid JSON' : 'Invalid JSON' }}
    </v-alert>

    <!-- STATUS MESSAGE -->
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

    <!-- EDITOR + SIDEBAR -->
    <v-row>

      <!-- EDITOR -->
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
                paddingLeft: `${8 + item.depth * 16}px`,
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
  </v-container>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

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
  background-color: rgba(100, 100, 100, 0.1);
}
</style>