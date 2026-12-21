import Romper from '../src/storyplayer';
import JSONEditor from 'jsoneditor';

window.addEventListener('resize', resizeWindow);

let romperInstance;
let loadedStoryJson;

function resizeWindow() {
}

// load demo stories
const stories = [
    'demo1.json',
    'demo2.json',
    'demo3.json',
    'demo2b.json',
    'demo4.json',
    "demo-form.json",
];

// jsoneditor
const options = {
    mode: 'tree',
};
const jsonEditor = new JSONEditor(document.getElementById('json-view'), options);

const promises = []
stories.forEach(storyFilename => promises.push(fetchFile(`./examples/${storyFilename}`)));
Promise.all(promises).then((texts) => {
    const divs = [];
    texts.forEach((text, i) => {
        const storyjson = JSON.parse(text);
        const name = storyjson.stories[0].name;
        const description = storyjson.stories[0].description;
        divs.push(addStoryOption(`./examples/${stories[i]}`, name, description));
    });
    divs.sort(function (a, b) {
        return (a.id < b.id) ? -1 : (a.id > b.id) ? 1 : 0;
    }).forEach(function (elem) {
        document.getElementById('choices').appendChild(elem);
    });
}).catch((rejection) => {
    console.warn('Could not load built-in demo file');
});

// return promise to fetch
function fetchFile(filename) {
    return fetch(filename)
        .then((response) => {
            if (response.ok) {
                return Promise.resolve(response.text());
            }
            return Promise.reject(response);
        })
    //     .catch((rejection) => {
    //         console.warn(`could not fetch story content for ${filename}: ${rejection.status} ${rejection.statusText}`);
    //         return Promise.reject(rejection);
    //     });
}

// render a story for user selection
function addStoryOption(filename, storyName, storyDescription) {
    const storyDiv = document.createElement('div');
    let id = storyName.replace(/ /g, '_');
    storyDiv.id = id.replace(/[^0-9a-zA-Z_]*/g, '_');
    const title = document.createElement('h3');
    title.textContent = storyName;
    const desc = document.createElement('p');
    desc.textContent = storyDescription;
    const selectButton = document.createElement('input');
    selectButton.type = "radio";
    selectButton.name = "story"
    selectButton.onclick = () => loadStory(filename);
    selectButton.textContent = "Select";

    storyDiv.appendChild(selectButton);
    storyDiv.appendChild(title);
    storyDiv.appendChild(desc);
    storyDiv.setAttribute("class", "story")
    return storyDiv;
}

// get a GET query parameter
function getParameterByName(name, url) {
    if (!url) url = window.location.href;
    name = name.replace(/[\[\]]/g, "\\$&");
    var regex = new RegExp("[?&]" + name + "(=([^&#]*)|&|#|$)"),
        results = regex.exec(url);
    if (!results) return null;
    if (!results[2]) return '';
    return decodeURIComponent(results[2].replace(/\+/g, " "));
}

// load a story from file whose path supplied in query
const getFilename = `./examples/${getParameterByName('storyjson')}`;

if (getFilename) {
    fetchFile(getFilename).then((text) => {
        const storyjson = JSON.parse(text);
        const name = storyjson.stories[0].name;
        const description = storyjson.stories[0].description;
        document.getElementById('choices').appendChild(addStoryOption(getFilename, name, description));
    })
        .catch((rejection) => {
            console.warn(`could not load GET story content`);
        });
}

// display a message to the user
function showMessage(messageText, error = false) {
    const messageDiv = document.getElementById('feedback');
    messageDiv.textContent = `${new Date().toLocaleTimeString()} - ${messageText}\r\n` + messageDiv.textContent;
    if (error) {
        messageDiv.classList.add('warning');
    } else {
        messageDiv.classList.remove('warning');
    }
}

// run edited json
function runEditedJson() {
    const storyJson = jsonEditor.get();
    try {
        run(storyJson);
        romperInstance.start(config.stories[0].id, {});
        showMessage('Story loaded - view the renderer.');
    } catch (e) {
        showMessage('Could not run your json - see the console!');
        console.log(e);
    }
}

// run some json through romper
function run(config) {
    document.getElementById('romper-target').innerHTML = '';
    loadedStoryJson = config;
    document.getElementById('runjson').removeAttribute('disabled');
    document.getElementById('runjson').classList.add('active');
    document.getElementById('restart-button').classList.add('active');
    document.getElementById('restart-button').removeAttribute('disabled');
    document.getElementById('story-title').textContent = `Play Story: ${config.stories[0].name}`;
    jsonEditor.set(config);
    
    romperInstance = Romper({
        target: document.getElementById('romper-target'),
        staticImageBaseUrl: '/src/assets/images/',
        analyticsLogger: dataObj => {
            console.log('ANALYTICS:', dataObj);
        },
        storyFetcher: id => Promise.resolve().then(
            () => config.stories.filter(storyObject => storyObject.id === id)[0]
        ),
        mediaFetcher: uri => Promise.resolve(uri).then(resolvedUri => resolvedUri ? resolvedUri : Promise.reject('cannot resolve uri')),
        representationCollectionFetcher: id => Promise.resolve(
            config.representation_collections
                .filter(presentationObject => presentationObject.id === id)[0]
        ).then(presentationObject => presentationObject ? presentationObject : Promise.reject('no such presentation object: ' + id)),
        assetCollectionFetcher: id => Promise.resolve(
            config.asset_collections
                .filter(assetCollectionObject => assetCollectionObject.id === id)[0]
        ).then(assetCollectionObject => assetCollectionObject ? assetCollectionObject : Promise.reject('no such asset collection: ' + id)),
        representationFetcher: id => Promise.resolve(
            config.representations
                .filter(representationObject => representationObject.id === id)[0]
        ).then(representationObject => representationObject ? representationObject : Promise.reject('no such representation: ' + id)),
        narrativeElementFetcher: id => Promise.resolve(
            config.narrative_elements
                .filter(narrativeElementObject => narrativeElementObject.id === id)[0]
        ).then(narrativeElementObject => narrativeElementObject ? narrativeElementObject : Promise.reject('no such narrative element: ' + id)),
    });

    romperInstance.start(config.stories[0].id, {});
}

function restart() {
    showMessage('Story restarted');
    romperInstance.restart(loadedStoryJson.stories[0].id, {});
    resizeWindow();
}

function addMeta(storyId) {
    const experienceIdMeta = document.querySelector('meta[name="experienceId"]');
    if (!experienceIdMeta) {
        const meta = document.createElement('meta');
        meta.name = 'experienceId';
        meta.content = storyId;
        document.getElementsByTagName('head')[0].appendChild(meta);
    } else {
        experienceIdMeta.setAttribute("content", storyId);
    }
}

// fetch a story, load and run it
function loadStory(filepath) {
    showMessage(`Loading ${filepath}`);
    document.getElementById('romper-target').innerHTML = "<p class='render-placeholder'>Select a demo story, press \"Load\", and it will be rendered here.</p>";
    fetch(filepath)
        .then((response) => {
            if (response.ok) {
                return Promise.resolve(response.text());
            }
            return Promise.reject(response);
        })
        .then((text) => {
            showMessage('Story loaded');
            const storyJson = JSON.parse(text);
            addMeta(storyJson.stories[0].id);
            jsonEditor.set(storyJson);
            document.getElementById('runjson').removeAttribute('disabled');
            document.getElementById('runjson').classList.add('active');
            document.getElementById('restart-button').setAttribute('disabled', "true");
            document.getElementById('restart-button').classList.remove('active');
            document.getElementById('story-title').textContent = "Play Story: No story selected";
        })
        .catch((rejection) => {
            showMessage(rejection);
            showMessage(`could not load story content: ${rejection.status} ${rejection.statusText}`, true);
        });
};


document.getElementById("restart-button").addEventListener('click', restart);
document.getElementById("runjson").addEventListener('click', runEditedJson);
