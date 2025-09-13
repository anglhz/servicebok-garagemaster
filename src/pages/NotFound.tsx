import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { useNativeApp } from "@/hooks/useNativeApp";
import SEO from "@/components/SEO";

const NotFound = () => {
  const location = useLocation();
  
  // Native app support
  useNativeApp();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <>
      <SEO title="404 – Sidan hittades inte | Servicebok" description="Sidan finns inte eller har flyttats." noIndex />
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <h1 className="text-4xl font-bold mb-4">404</h1>
          <p className="text-xl text-gray-600 mb-4">Oops! Sidan hittades inte</p>
          <a href="/" className="text-blue-500 hover:text-blue-700 underline">
            Tillbaka till startsidan
          </a>
        </div>
      </div>
    </>
  );
};

export default NotFound;
