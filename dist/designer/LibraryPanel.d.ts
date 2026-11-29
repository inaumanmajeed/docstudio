import { type PublishedComponent } from './library.js';
export declare function LibraryPanel(props: {
    readonly onPublish: ((published: PublishedComponent) => void) | undefined;
    readonly onOpenVersion: ((published: PublishedComponent) => void) | undefined;
}): React.JSX.Element;
