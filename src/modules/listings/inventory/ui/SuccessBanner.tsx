export const SuccessBanner = ({ text }: { text: string }) => (
  <div role="status" className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
    <p className="text-sm text-green-800">{text}</p>
  </div>
);
