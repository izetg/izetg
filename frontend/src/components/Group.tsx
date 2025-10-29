import React, { ReactNode } from 'react';
import { View, ViewStyle } from 'react-native';

/**
 * Safe wrapper component that handles optional styling
 * 
 * Use this instead of Fragment when you need conditional styling:
 * 
 * @example
 * // Good - with style
 * <Group style={styles.container}>
 *   <Text>Content</Text>
 * </Group>
 * 
 * // Good - without style (renders Fragment)
 * <Group>
 *   <Text>Content</Text>
 * </Group>
 * 
 * // Bad - DON'T DO THIS
 * <Fragment style={styles.container}>  // Fragment doesn't accept style!
 *   <Text>Content</Text>
 * </Fragment>
 */

interface GroupProps {
  style?: ViewStyle;
  children: ReactNode;
}

export const Group: React.FC<GroupProps> = ({ style, children }) => {
  // If style is provided, use View. Otherwise, use Fragment for minimal overhead
  return style ? <View style={style}>{children}</View> : <>{children}</>;
};
