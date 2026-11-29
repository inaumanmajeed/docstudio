import { type JSX } from 'react';
export interface SelectOption {
    readonly value: string;
    readonly label: string;
    readonly group?: string;
}
export interface SelectProps {
    readonly label: string;
    readonly value: string;
    readonly options: readonly SelectOption[];
    readonly onChange: (value: string) => void;
    readonly disabled?: boolean;
    readonly placeholder?: string;
    readonly emptyLabel?: string;
    readonly allowEmpty?: boolean;
    readonly invalid?: boolean;
    readonly id?: string;
    readonly className?: string;
    readonly title?: string;
}
export declare function Select(props: SelectProps): JSX.Element;
