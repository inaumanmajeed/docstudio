# docstudio/server

Node-only. It contains the PDF service, the storage adapters and the HTTP handler used by the example host.

```ts
import { createPdfService, createHostHandler, createFileStorage } from 'docstudio/server';
```

The export resolves only under the `node` condition. Playwright is an optional peer: install it and Chromium where you run the service.

## Areas

| Area        | Main exports                                                                                                                |
| ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| PDF service | `createPdfService`, `launchPlaywright`, `createPdfHandler`, `createPdfHttpServer`, `DEFAULT_SERVICE_LIMITS`, `DOCUMENT_CSP` |
| Images      | `prepareAssets`, `fetchRemoteImage`, `isPrivateAddress`, `createNodeNetwork`                                                |
| Storage     | `createMemoryStorage`, `createFileStorage`, the `Storage` ports, `DEFAULT_STORAGE_LIMITS`                                   |
| Host        | `createHostHandler`, `assetResolverFor`, `resolverForDocument`, `DEFAULT_HOST_LIMITS`                                       |

## Reference

The sections below are generated from the exported source. Behavior and limits: [PDF service](article:ref-server), [Storage and host handler](article:ref-host).
