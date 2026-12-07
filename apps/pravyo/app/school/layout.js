import SchoolInquiryAlert from "@/components/school/SchoolInquiryAlert";

/** Every school page: alerts the school when a new inquiry arrives. */
export default function SchoolLayout({ children }) {
  return (
    <>
      <SchoolInquiryAlert />
      {children}
    </>
  );
}
