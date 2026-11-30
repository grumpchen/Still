import {test,expect} from '@playwright/test';
import {mockAssistant} from './helpers/mock-assistant';

test('Console edits the selected widget and retains status across a global plugin toggle',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('still-first-run-tutorial-v1','done'));
  await page.goto('/design-preview.html');
  await page.getByRole('button',{name:'Open Console'}).click();
  const panel=page.getByRole('dialog',{name:'Console',exact:true});
  await expect(panel.getByRole('tab',{name:'Widgets'})).toHaveAttribute('aria-selected','true');
  await panel.getByRole('option').first().click();
  await panel.getByRole('tab',{name:'Workspaces'}).click();
  await panel.locator('.still-console-workspace-row').filter({hasText:'Design'}).getByRole('button',{name:'Switch'}).click();
  await panel.getByRole('tab',{name:'Widgets'}).click();
  const assertSelectionMatchesInspector=async()=>{
    const selected=panel.getByRole('listbox',{name:'Widgets'}).getByRole('option',{selected:true});
    await expect(selected).toHaveCount(1);
    await expect(panel.locator('.still-console-widget-name b')).toHaveText(await selected.locator('b').innerText());
  };
  await assertSelectionMatchesInspector();
  await panel.getByRole('option',{name:/Notes/}).first().click();
  await panel.getByRole('combobox',{name:'Color Tag',exact:true}).selectOption('blue');
  await expect(panel.getByRole('combobox',{name:'Task status',exact:true})).toHaveCount(0);
  await panel.getByRole('tab',{name:'Plugins'}).click();
  await panel.getByRole('button',{name:'Browse tagged widgets'}).click();
  await assertSelectionMatchesInspector();
  await panel.locator('.still-console-filter button').click();
  await panel.getByRole('tab',{name:'Plugins'}).click();
  await panel.getByRole('checkbox',{name:'Task Status enabled'}).check();
  await panel.getByRole('tab',{name:'Widgets'}).click();
  await panel.getByRole('combobox',{name:'Task status',exact:true}).selectOption('in-progress');
  await panel.getByRole('tab',{name:'Plugins'}).click();
  await panel.getByRole('checkbox',{name:'Task Status enabled'}).uncheck();
  await panel.getByRole('tab',{name:'Widgets'}).click();
  await expect(panel.getByRole('combobox',{name:'Task status',exact:true})).toHaveCount(0);
  await panel.getByRole('tab',{name:'Plugins'}).click();
  await panel.getByRole('checkbox',{name:'Task Status enabled'}).check();
  await panel.getByRole('tab',{name:'Widgets'}).click();
  await expect(panel.getByRole('combobox',{name:'Task status',exact:true})).toHaveValue('in-progress');
  await page.setViewportSize({width:600,height:760});
  await panel.getByRole('tab',{name:'Plugins',exact:true}).click();
  await panel.getByRole('tab',{name:'Widgets',exact:true}).click();
  await panel.getByRole('button',{name:'Locate',exact:true}).click();
  await expect(panel).toHaveCount(0);
});

test('Console saves instructions for the shared AI and stops its automation',async({page})=>{
  await mockAssistant(page);
  await page.addInitScript(()=>{
    localStorage.setItem('still-first-run-tutorial-v1','done');
    localStorage.setItem('still-assistant-share-workspace-image','false');
  });
  await page.goto('/design-preview.html');
  await page.evaluate(()=>{
    const target=window as any;
    const ipc=target.__TAURI_INTERNALS__,invoke=ipc.invoke;
    target.aiRequests=[];
    ipc.invoke=(command:string,args:any)=>{
      if(command==='assistant_chat')target.aiRequests.push(args.request);
      return invoke(command,args);
    };
  });
  const openConsole=async()=>{
    await page.getByRole('button',{name:'Open Console',exact:true}).click();
    const panel=page.getByRole('dialog',{name:'Console',exact:true});
    await panel.getByRole('tab',{name:'AI',exact:true}).click();
    return panel;
  };
  let consolePanel=await openConsole();
  const instructions=consolePanel.getByRole('textbox',{name:'Instructions for this mode',exact:true});
  await instructions.fill('Always cite the equation and define its variables.');
  await consolePanel.getByRole('tab',{name:'Plugins',exact:true}).click();
  await consolePanel.getByRole('tab',{name:'AI',exact:true}).click();
  await expect(instructions).toHaveValue('Always cite the equation and define its variables.');
  await consolePanel.getByRole('button',{name:'Save instructions',exact:true}).click();
  await consolePanel.getByText('Model, permissions and memory',{exact:true}).click();
  await expect(consolePanel.getByRole('combobox',{name:'AI model',exact:true})).toHaveValue('gemini::mock-model');
  await consolePanel.getByRole('button',{name:'Close dialog',exact:true}).click();

  await page.getByRole('button',{name:'Still AI',exact:true}).click();
  const assistant=page.locator('#ai-sidebar');
  await assistant.getByLabel('Message Still AI').fill('Check my work every 5 seconds');
  await assistant.getByLabel('Message Still AI').press('Enter');
  await expect.poll(()=>page.evaluate(()=>(window as any).aiRequests[0]?.mode_instructions)).toContain('Always cite the equation');
  await assistant.getByRole('button',{name:'Close AI sidebar'}).click();

  consolePanel=await openConsole();
  await expect(consolePanel.getByRole('status')).toContainText('Every 5 seconds');
  await consolePanel.getByRole('button',{name:'Stop automation',exact:true}).click();
  await expect(consolePanel.getByRole('status')).toHaveText('Idle');
});
