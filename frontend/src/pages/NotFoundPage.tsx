import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';
import { AmbientHeader3D } from '@/components/three/AmbientHeader3D';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  useEffect(() => {
    document.title = 'Page Not Found — 9X Shelf by Quantum9X';
  }, []);

  return (
    <div className="w-full pb-24 md:pb-20">
      <AmbientHeader3D
        eyebrow="Error 404"
        title="This Shelf Is Empty."
        description="The page you requested could not be found on 9X Shelf. Explore our published digital editions or return to the homepage."
      />
      <div className="page-shell mt-10 flex flex-wrap gap-3">
        <Button asChild>
          <Link to="/">
            <ArrowLeft className="h-4 w-4" />
            Back to Homepage
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to="/books">
            <Compass className="h-4 w-4 text-[#3457C9]" />
            Explore Books
          </Link>
        </Button>
      </div>
    </div>
  );
}
