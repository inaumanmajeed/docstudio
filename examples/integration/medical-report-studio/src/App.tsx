import { Designer } from 'docstudio/designer';

export function App(): React.JSX.Element {
  return (
    <div style={{ height: '100vh' }}>
      <Designer
        onSubmit={({ template, data }) => {
          console.log('DocStudio Medical Report Template:', template);
          console.log('DocStudio Medical Report Data:', data);
        }}
      />
    </div>
  );
}
