# Save errors

## Symptom

Save to server reports an error.

## Likely causes

- **Conflict**: the stored revision changed after you opened the document.
- **Too large**: the template is bigger than 5 MB.
- **Unauthorized**: the host requires a token.
- The template is not valid.
- The server is not reachable.

## Diagnose

1. Read the status text in the header bar.
2. Check the host log and the network response.

## Solution

- Reload to get the newest revision and repeat your edit.
- Reduce the template size.
- Open the host with the token the server expects.
- Fix problems shown in the Problems tab.

## Limitation

The example host stores one template named `main`.
