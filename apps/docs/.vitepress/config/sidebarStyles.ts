import type { DefaultTheme } from 'vitepress';
import { styleDisplayName } from '../theme/utils/styleName.ts';
import avatarStyles from './avatarStyles.ts';

const sidebar: DefaultTheme.SidebarItem[] = [
  {
    text: 'Styles',
    items: Object.keys(avatarStyles)
      .sort((a, b) => a.localeCompare(b))
      .map((styleName) => {
        const label = styleDisplayName(styleName);

        return { text: label, link: `/styles/${styleName}/` };
      }),
  },
];

export default sidebar;
