# VanishKey - React Fragment Best Practices

## ❌ WRONG - Fragment with Style

```tsx
// BAD - Fragment doesn't accept style prop!
<Fragment style={styles.container}>
  <Text>Hello</Text>
</Fragment>

// BAD - Short syntax with style
<> 
  <Text style={styles.text}>Hello</Text>  // This is ok
</> {/* style prop on Fragment itself = ERROR */}
```

**Error**: `React.Fragment` only accepts `key` and `children` props. Style causes LogBox warnings.

---

## ✅ CORRECT Solutions

### Option 1: Use View Directly

```tsx
import { View } from 'react-native';

<View style={styles.container}>
  <Text>Hello</Text>
</View>
```

**When to use**: Always safe, but adds an extra native view to the hierarchy.

---

### Option 2: Use Group Helper (Recommended)

```tsx
import { Group } from '../components/Group';

// With style - renders View
<Group style={styles.container}>
  <Text>Hello</Text>
</Group>

// Without style - renders Fragment (no extra view)
<Group>
  <Text>Hello</Text>
</Group>
```

**When to use**: When you want conditional styling with minimal overhead.

**Benefits**:
- No style → renders `<Fragment>` (zero overhead)
- With style → renders `<View>` (proper styling)
- Type-safe (TypeScript enforced)
- ESLint protected

---

## 🛡️ ESLint Protection

`.eslintrc.js` includes:

```js
'react/jsx-no-useless-fragment': ['warn', { allowExpressions: true }]
```

This warns you if:
- Fragment is used unnecessarily
- Fragment receives invalid props (like style)

---

## 📋 Migration Checklist

When refactoring existing code:

1. **Search for Fragment + style**:
   ```bash
   grep -r "<Fragment.*style" src/
   grep -r "<>.*style=" src/
   ```

2. **Replace patterns**:
   - `<Fragment style={...}>` → `<View style={...}>`
   - OR: `<Fragment style={...}>` → `<Group style={...}>`

3. **Add imports**:
   ```tsx
   import { View } from 'react-native';
   // OR
   import { Group } from '../components/Group';
   ```

4. **Test**:
   - Open all screens
   - Check LogBox for warnings
   - Verify styling intact

---

## 🧪 Example Conversions

### Before (WRONG)
```tsx
const MyComponent = ({ style, children }) => (
  <Fragment style={style}>  {/* ERROR! */}
    {children}
  </Fragment>
);
```

### After (CORRECT - Option 1)
```tsx
const MyComponent = ({ style, children }) => (
  <View style={style}>
    {children}
  </View>
);
```

### After (CORRECT - Option 2)
```tsx
import { Group } from '../components/Group';

const MyComponent = ({ style, children }) => (
  <Group style={style}>
    {children}
  </Group>
);
```

---

## 🎯 Best Practices

1. **Default to View**: If unsure, use `<View>`. It's always safe.

2. **Use Group for flexibility**: When component may or may not receive style.

3. **Fragment for lists only**: Use Fragment only when:
   - No style needed
   - Grouping elements (especially in lists with `key` prop)
   ```tsx
   <Fragment key={item.id}>
     <Text>{item.title}</Text>
     <Text>{item.subtitle}</Text>
   </Fragment>
   ```

4. **Never pass style to Fragment**: If you need styling, you need View (or Group).

---

## 🔍 Common Patterns

### Pattern 1: Conditional Container

```tsx
// BEFORE (WRONG)
const Wrapper = ({ hasStyle, children }) => (
  hasStyle ? 
    <View style={styles.box}>{children}</View> : 
    <Fragment style={styles.box}>{children}</Fragment>  // ERROR!
);

// AFTER (CORRECT)
import { Group } from '../components/Group';

const Wrapper = ({ hasStyle, children }) => (
  <Group style={hasStyle ? styles.box : undefined}>
    {children}
  </Group>
);
```

### Pattern 2: Component with Optional Style

```tsx
// BEFORE (WRONG)
interface Props {
  style?: ViewStyle;
  children: ReactNode;
}

const Card = ({ style, children }: Props) => (
  <Fragment style={style}>{children}</Fragment>  // ERROR!
);

// AFTER (CORRECT)
import { Group } from '../components/Group';

const Card = ({ style, children }: Props) => (
  <Group style={style}>{children}</Group>
);
```

---

## ⚠️ Edge Cases

### When Fragment IS Correct

Fragment without props is always fine:

```tsx
// ✅ GOOD - No props
<Fragment>
  <Text>Line 1</Text>
  <Text>Line 2</Text>
</Fragment>

// ✅ GOOD - Only key prop (in lists)
<Fragment key={item.id}>
  <Text>{item.title}</Text>
</Fragment>

// ✅ GOOD - Short syntax, no props
<>
  <Text>Hello</Text>
  <Text>World</Text>
</>
```

### When View IS Required

```tsx
// ✅ GOOD - Always use View for:

// 1. Layout/positioning
<View style={{ flexDirection: 'row', padding: 10 }}>
  <Text>Left</Text>
  <Text>Right</Text>
</View>

// 2. Touch handling
<View onPress={handlePress}>
  <Text>Tap me</Text>
</View>

// 3. Visual styling
<View style={{ backgroundColor: 'red', borderRadius: 8 }}>
  <Text>Styled box</Text>
</View>
```

---

## 📖 References

- [React Fragments Documentation](https://react.dev/reference/react/Fragment)
- [React Native View Component](https://reactnative.dev/docs/view)
- ESLint Rule: `react/jsx-no-useless-fragment`

---

**Summary**: Never use `<Fragment style={...}>`. Use `<View style={...}>` or `<Group style={...}>` instead.
