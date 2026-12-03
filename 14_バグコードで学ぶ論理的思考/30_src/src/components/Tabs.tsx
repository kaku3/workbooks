interface TabsProps<T extends string> {
  id: string;
  label: string;
  items: {value: T; label: string}[];
  value: T;
  onChange: (value: T) => void;
}

export function Tabs<T extends string>({id, label, items, value, onChange}: TabsProps<T>) {
  return <div className="tabs" role="tablist" aria-label={label}>
    {items.map((item,index)=><button key={item.value} id={`${id}-tab-${item.value}`}
      role="tab" type="button" aria-selected={item.value===value} aria-controls={`${id}-panel-${item.value}`}
      tabIndex={item.value===value?0:-1} onClick={()=>onChange(item.value)} onKeyDown={event=>{
        let next=index;
        if(event.key==='ArrowRight')next=(index+1)%items.length;
        else if(event.key==='ArrowLeft')next=(index+items.length-1)%items.length;
        else if(event.key==='Home')next=0;
        else if(event.key==='End')next=items.length-1;
        else return;
        event.preventDefault();onChange(items[next].value);
        document.getElementById(`${id}-tab-${items[next].value}`)?.focus();
      }}>{item.label}</button>)}
  </div>;
}
