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

test('type-wide Clock affects Notes across workspaces and new Notes after reload',async({page})=>{
  await mockAssistant(page,{
    intent:'workspace_action',reply:'Proposed a type setting.',layout:[],actions:[],
    workbenchActions:[{operation:'widgetTypeAddon.set',widgetType:'notes',addonId:'clock-timer',enabled:true}],
  });
  await page.addInitScript(()=>{
    localStorage.setItem('still-first-run-tutorial-v1','done');
    localStorage.setItem('still-assistant-share-workspace-image','false');
  });
  await page.goto('/design-preview.html');
  const panel=page.getByRole('dialog',{name:'Console',exact:true});
  async function openWidgetTypes(){
    await page.getByRole('button',{name:'Open Console',exact:true}).click();
    await panel.getByRole('button',{name:'By type',exact:true}).click();
  }
  await openWidgetTypes();
  await expect(panel.locator('.still-console-plugin-row').filter({hasText:'Tag color'})).toBeVisible();
  await expect(panel.locator('.still-console-plugin-row').filter({hasText:'Task status'})).toBeVisible();
  const notesClock=panel.getByRole('checkbox',{name:/Clock add-on for all Notes widgets/i});
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('still-workspace-v2')||'null'));
  await expect(notesClock).not.toBeChecked();
  await panel.getByRole('button',{name:'Close dialog',exact:true}).click();
  await page.getByRole('button',{name:'Still AI',exact:true}).click();
  const assistant=page.locator('#ai-sidebar');
  await assistant.getByLabel('Message Still AI').fill('Add the clock plugin to all Notes widgets');
  await assistant.getByLabel('Message Still AI').press('Enter');
  await expect(assistant.getByText(/New widgets of this type will default to on/)).toBeVisible();
  await assistant.getByRole('button',{name:'Close AI sidebar'}).click();
  await openWidgetTypes();
  await expect(notesClock).toBeChecked();
  await expect.poll(async()=>{
    const state=await saved();
    const owners=state?.workspaces.filter((workspace:any)=>workspace.widgets.some((widget:any)=>widget.type==='notes'))??[];
    return owners.length>=2&&owners.every((workspace:any)=>workspace.widgets
      .filter((widget:any)=>widget.type==='notes').every((widget:any)=>widget.clockPluginEnabled));
  }).toBe(true);
  expect((await saved()).workspaces.flatMap((workspace:any)=>workspace.widgets)
    .filter((widget:any)=>widget.type==='files').every((widget:any)=>!widget.clockPluginEnabled)).toBe(true);

  await page.reload();
  const dashboard=page.locator('.dashboard-home');
  await dashboard.getByRole('button',{name:'Edit Layout',exact:true}).click();
  await dashboard.getByRole('combobox',{name:'Add module',exact:true}).selectOption('notes');
  await dashboard.getByRole('button',{name:'Add module',exact:true}).click();
  await dashboard.getByRole('button',{name:'Done',exact:true}).click();
  await dashboard.locator('.dashboard-notes-module .dashboard-clock-control').first().click();
  await expect(dashboard.locator('.dashboard-clock-popover:popover-open')).toBeVisible();
  await page.keyboard.press('Escape');
  await openWidgetTypes();
  await expect(notesClock).toBeChecked();
  await panel.getByRole('tab',{name:'Workspaces',exact:true}).click();
  await panel.locator('.still-console-workspace-row').filter({has:page.getByText('Design',{exact:true})})
    .getByRole('button',{name:'Switch',exact:true}).click();
  await panel.getByRole('button',{name:'Close dialog',exact:true}).click();
  const design=async()=> (await saved()).workspaces.find((workspace:any)=>workspace.name==='Design');
  const knownIds=new Set((await design()).widgets.map((widget:any)=>widget.id));
  await page.getByRole('button',{name:'Still AI',exact:true}).click();
  await assistant.getByLabel('Message Still AI').fill('Add a Notes widget');
  await assistant.getByLabel('Message Still AI').press('Enter');
  await expect.poll(async()=> (await design()).widgets
    .find((widget:any)=>widget.type==='notes'&&!knownIds.has(widget.id))?.clockPluginEnabled).toBe(true);
  await assistant.getByRole('button',{name:'Close AI sidebar'}).click();

  await openWidgetTypes();
  await notesClock.uncheck();
  await expect.poll(async()=> (await saved()).workspaces.flatMap((workspace:any)=>workspace.widgets)
    .filter((widget:any)=>widget.type==='notes').every((widget:any)=>!widget.clockPluginEnabled)).toBe(true);

  const scope=panel.getByRole('checkbox',{name:'All widgets',exact:true});
  const types=panel.getByRole('combobox',{name:'Widget type',exact:true});
  const allClock=panel.getByRole('checkbox',{name:'Clock add-on for all widgets',exact:true});
  await scope.check();
  await expect(types).toBeDisabled();
  await allClock.check();
  await scope.uncheck();
  await expect(types).toBeEnabled();
  await expect(notesClock).toBeChecked();
  await notesClock.uncheck();
  await types.selectOption('files');
  await expect(panel.getByRole('checkbox',{name:'Clock add-on for all Files widgets',exact:true})).toBeChecked();
  await scope.check();
  await expect(allClock).toHaveJSProperty('indeterminate',true);
  await allClock.click();
  await expect(allClock).toBeChecked();
  await scope.uncheck();
  await types.selectOption('notes');
  await expect(notesClock).toBeChecked();

});

test('All widgets Lock locks every existing widget and relocks widgets unlocked individually',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('still-first-run-tutorial-v1','done'));
  await page.goto('/design-preview.html');
  await page.getByRole('button',{name:'Open Console',exact:true}).click();
  const panel=page.getByRole('dialog',{name:'Console',exact:true});
  await panel.getByRole('tab',{name:'Workspaces',exact:true}).click();
  await panel.locator('.still-console-workspace-row').filter({hasText:'Design'})
    .getByRole('button',{name:'Switch',exact:true}).click();
  await panel.getByRole('tab',{name:'Widgets',exact:true}).click();
  await panel.getByRole('button',{name:'By type',exact:true}).click();
  const allWidgets=panel.getByRole('checkbox',{name:'All widgets',exact:true});
  await allWidgets.check();
  const allLock=panel.getByRole('checkbox',{name:'Lock for all widgets',exact:true});
  await allLock.check();
  const readSavedState=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('still-workspace-v2')||'null'));
  await expect.poll(async()=>{
    const state=await readSavedState();
    return state?.workspaces.every((workspace:any)=>workspace.widgets.every((widget:any)=>widget.lockPluginEnabled&&widget.locked));
  }).toBe(true);

  await panel.getByRole('button',{name:'This workspace',exact:true}).click();
  const firstWidget=panel.getByRole('listbox',{name:'Widgets'}).getByRole('option').first();
  await firstWidget.click();
  const inspectorLock=panel.getByRole('checkbox',{name:'Lock widget',exact:true});
  await expect(inspectorLock).toBeChecked();
  await inspectorLock.uncheck();
  await panel.getByRole('button',{name:'By type',exact:true}).click();
  await panel.getByRole('checkbox',{name:'All widgets',exact:true}).check();
  await expect(allLock).not.toBeChecked();
  await expect(allLock).toHaveJSProperty('indeterminate',true);
  await allLock.check();
  await expect.poll(async()=>{
    const state=await readSavedState();
    return state?.workspaces.every((workspace:any)=>workspace.widgets.every((widget:any)=>widget.lockPluginEnabled&&widget.locked));
  }).toBe(true);
});

test('Console drag follows the grab point and can reverse and regrab',async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  await page.addInitScript(()=>localStorage.setItem('still-first-run-tutorial-v1','done'));
  await page.goto('/design-preview.html');
  await page.getByRole('button',{name:'Open Console',exact:true}).click();
  const panel=page.getByRole('dialog',{name:'Console',exact:true});
  const start=(await panel.boundingBox())!;
  const grab={x:start.x+100,y:start.y+16};
  await page.mouse.move(grab.x,grab.y);
  await page.mouse.down();
  await page.mouse.move(grab.x-110,grab.y+35,{steps:5});
  await expect.poll(async()=>Math.round((await panel.boundingBox())!.x)).toBe(Math.round(start.x-110));
  await page.mouse.move(grab.x-35,grab.y+12,{steps:4});
  await page.mouse.up();
  const released=(await panel.boundingBox())!;
  expect(released.x).toBeCloseTo(start.x-35,0);
  expect(released.y).toBeCloseTo(start.y+12,0);

  await page.mouse.move(released.x+100,released.y+16);
  await page.mouse.down();
  await page.mouse.move(0,0,{steps:4});
  await page.mouse.up();
  const clamped=(await panel.boundingBox())!;
  expect(clamped.x).toBeCloseTo(0,0);
  expect(clamped.y).toBeCloseTo(0,0);
  await panel.getByRole('tab',{name:'Plugins',exact:true}).click();
  await expect(panel.getByRole('checkbox',{name:'Clock Timer enabled',exact:true})).toBeChecked();
});
