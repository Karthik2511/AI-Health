// Dev-only guard to detect string booleans passed to native components
// Logs a warning with component and prop names to help isolate crashes like
// "java.lang.String cannot be cast to java.lang.Boolean" on Android.

// Only install once
let installed = false;

export function installPropStringGuard() {
  if (installed) return;
  installed = true;
  try {
    const React = require('react');
    const originalCreateElement = React.createElement;

    // Common boolean-ish prop names in RN. We also generically check for string 'true'/'false'.
    const booleanCandidates = new Set([
      'enabled',
      'disabled',
      'editable',
      'multiline',
      'secureTextEntry',
      'scrollEnabled',
      'removeClippedSubviews',
      'showsVerticalScrollIndicator',
      'showsHorizontalScrollIndicator',
      'inverted',
      'allowFontScaling',
      'focusable',
      'accessible',
      'importantForAccessibility',
      'allowFontScaling',
      'ellipsizeMode', // string but sometimes misused
      'useNativeDriver',
      'bounces',
      'alwaysBounceVertical',
      'alwaysBounceHorizontal',
      'keyboardShouldPersistTaps', // string options, but caught in generic below
      'nestedScrollEnabled',
      'centerContent',
      'persistentScrollbar',
      'scrollToOverflowEnabled',
    ]);

    // Patch createElement
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function captureStackSnippet(): string | null {
      const err = new Error();
      const stack = (err.stack || '').split('\n').slice(2);
      // Find first project frame (heuristic: contains path to project folder)
      const hit = stack.find(l => /ai-health-detection[\\/](screens|navigation|services|components)/.test(l));
      if (!hit) return null;
      return hit.trim();
    }

    const verbose = process.env.EXPO_PUBLIC_PROP_GUARD_VERBOSE === '1';
    const throwMode = process.env.EXPO_PUBLIC_PROP_GUARD_THROW === '1';

    (React as any).createElement = function patchedCreateElement(type: any, props: any, ...children: any[]) {
      if (__DEV__ && props && typeof props === 'object') {
        // Heuristic: check if this is likely a host component (string) or a function with native tag
        const typeName = typeof type === 'string' ? type : (type?.displayName || type?.name || 'Unknown');

        for (const [key, value] of Object.entries(props)) {
          if (value == null) continue;

          // Generic catch: string 'true'/'false' (any case) OR likely boolean-looking values ('0'/'1')
          if (typeof value === 'string') {
            const lower = value.toLowerCase();
            if (lower === 'true' || lower === 'false' || lower === '0' || lower === '1') {
              // eslint-disable-next-line no-console
              const stackInfo = verbose ? captureStackSnippet() : null;
              console.warn(
                `[prop-guard] Suspicious string for boolean: <${typeName} ${key}="${value}">`+
                ` -> use {${lower === 'true' || lower === '1'}}` +
                (stackInfo ? `\n  at ${stackInfo}` : '')
              );
            }
          }

          // Candidate-specific: non-boolean values where boolean expected
          if (booleanCandidates.has(key) && typeof value !== 'boolean') {
            // eslint-disable-next-line no-console
            const stackInfo = verbose ? captureStackSnippet() : null;
            console.warn(
              `[prop-guard] Non-boolean for candidate prop '${key}' on <${typeName}>:`,
              value,
              stackInfo ? `\n  at ${stackInfo}` : ''
            );
          }

          // Heuristic: prop name pattern (starts with is/has, ends with Enabled/Visible) but value not boolean
          if (/^(is|has)[A-Z]/.test(key) || /(Enabled|Visible)$/.test(key)) {
            if (typeof value !== 'boolean') {
              // eslint-disable-next-line no-console
              const stackInfo = verbose ? captureStackSnippet() : null;
              console.warn(`[prop-guard] Pattern boolean prop '${key}' not boolean on <${typeName}>:`, value, stackInfo ? `\n  at ${stackInfo}` : '');
            }
          }

          // Auto-coercion safety net: convert suspicious string values to booleans before reaching native
          if (typeof value === 'string') {
            const lower = value.toLowerCase();
            if ((lower === 'true' || lower === 'false' || lower === '0' || lower === '1') && (booleanCandidates.has(key) || /^(is|has)[A-Z]/.test(key) || /(Enabled|Visible)$/.test(key))) {
              // eslint-disable-next-line no-console
              const stackInfo = verbose ? captureStackSnippet() : null;
              if (throwMode) {
                const msg = `[prop-guard] ThrowMode: '${key}' on <${typeName}> received string "${value}"; convert to boolean at source.` + (stackInfo ? `\n  at ${stackInfo}` : '');
                // eslint-disable-next-line no-console
                console.error(msg);
                throw new Error(msg);
              } else {
                console.warn(`[prop-guard] Auto-coercing '${key}' on <${typeName}> from string "${value}" to boolean` + (stackInfo ? `\n  at ${stackInfo}` : ''));
                // Mutate the prop directly (safe in dev tooling context)
                // @ts-ignore
                props[key] = (lower === 'true' || lower === '1');
              }
            }
          }
        }
      }

      return originalCreateElement(type, props, ...children);
    };
  } catch {
    // no-op in case React resolution fails; guard is best-effort
  }
}
