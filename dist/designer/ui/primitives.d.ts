import { type JSX, type ReactNode } from 'react';
import { type IconName } from './icons.js';
export declare function IconButton(props: {
    readonly icon: IconName;
    readonly label: string;
    readonly onClick?: () => void;
    readonly disabled?: boolean;
    readonly pressed?: boolean;
    readonly tone?: 'default' | 'danger';
    readonly tip?: string;
}): JSX.Element;
export interface SegmentOption<T extends string> {
    readonly value: T;
    readonly label: string;
    readonly icon?: IconName;
    readonly tip?: string;
}
export declare function Segmented<T extends string>(props: {
    readonly label: string;
    readonly value: T;
    readonly options: readonly SegmentOption<T>[];
    readonly onChange: (value: T) => void;
    readonly iconOnly?: boolean;
    readonly none?: boolean;
    readonly disabled?: boolean;
}): JSX.Element;
export declare function Group(props: {
    readonly title: string;
    readonly children: ReactNode;
    readonly defaultOpen?: boolean;
    readonly open?: boolean;
    readonly onToggle?: () => void;
}): JSX.Element;
export declare function EmptyState(props: {
    readonly icon: IconName;
    readonly title: string;
    readonly hint?: string;
}): JSX.Element;
export declare function SwitchRow(props: {
    readonly label: string;
    readonly ariaLabel?: string;
    readonly checked: boolean;
    readonly disabled?: boolean;
    readonly onChange: (value: boolean) => void;
}): JSX.Element;
export declare function ToggleButton(props: {
    readonly label: string;
    readonly pressed: boolean;
    readonly disabled?: boolean;
    readonly style?: 'bold' | 'italic';
    readonly onClick: () => void;
    readonly children: ReactNode;
}): JSX.Element;
