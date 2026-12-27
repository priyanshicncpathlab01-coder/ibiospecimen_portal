import { forwardRef, useId } from 'react';
import { Search } from 'lucide-react';
import Input from '../../Input';

/**
 * Searchable dropdown: the existing Input with a native <datalist>, so typing filters the suggestions.
 * A value that isn't in the list is still accepted unless the caller's validation says otherwise.
 */
const SearchableInput = forwardRef(function SearchableInput({ suggestions, ...props }, ref) {
  const listId = useId();
  return (
    <>
      <Input ref={ref} icon={Search} list={listId} autoComplete="off" {...props} />
      <datalist id={listId}>
        {suggestions.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
    </>
  );
});

export default SearchableInput;
